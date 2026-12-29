import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { progressAPI } from '../services/api';
import { reportLoadFailure } from '../utils/reportError';
import PageHeader from '../components/ui/PageHeader';
import PageShell from '../components/ui/PageShell';
import Segmented from '../components/ui/Segmented';
import EditProgressModal from '../components/settings/EditProgressModal';
import PlanSettings from '../components/settings/PlanSettings';
import PreferencesSettings from '../components/settings/PreferencesSettings';
import ProfileSettings from '../components/settings/ProfileSettings';

// The page's three parts, by their names in the address. The names are older than
// the page's present shape and other places link to them (the assistant, the
// Progress page), so they stay; "help" was once a part of its own.
const TABS = [
  { id: 'memorization', labelKey: 'settings.plan' },
  { id: 'profile', labelKey: 'settings.profile' },
  { id: 'appearance', labelKey: 'settings.preferences' },
];
const RENAMED = { help: 'appearance' };

export default function Settings() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = searchParams.get('tab');
  // An address that names no part (or one that is gone) opens the first.
  const tab = TABS.find(({ id }) => id === (RENAMED[asked] ?? asked))?.id ?? TABS[0].id;

  const [memorizedJuz, setMemorizedJuz] = useState([]);
  const [memorizedPageNums, setMemorizedPageNums] = useState([]);
  // The verse ranges behind any page that is only partly memorized — the editor
  // needs them to seed itself exactly, or saving would round them up to whole pages.
  const [partialPages, setPartialPages] = useState([]);
  // Whether the three above hold the account's real progress: 'loading' |
  // 'ready' | 'error'. The editor seeds itself from them, so it only opens once
  // they are ready — a failed read used to leave them empty and open an editor
  // that showed (and could save) "nothing memorized" (H-02).
  const [progressLoad, setProgressLoad] = useState('loading');
  const [todayStats, setTodayStats] = useState(null);
  const [editing, setEditing] = useState(false);
  // Arrived with ?edit=1 (the Progress page's Edit): open once the read is in.
  const [editRequested, setEditRequested] = useState(false);

  // Load (or reload, after a save or a reset) the memorized pages. The editor
  // seeds itself from memorizedPageNums AND partialPages, so they always come
  // in together — stale partials would re-seed the half pages wrongly.
  const latest = useRef(0);
  const loadProgress = useCallback(() => {
    const req = ++latest.current;
    setProgressLoad('loading');
    return Promise.all([
      progressAPI.getJuzProgress(),
      progressAPI.getAllProgress(),
    ]).then(([juzRes, allRes]) => {
      if (req !== latest.current) return;
      setMemorizedJuz(juzRes.data.data);
      setMemorizedPageNums(allRes.data.data.memorizedPages ?? []);
      setPartialPages(allRes.data.data.partialPages ?? []);
      setProgressLoad('ready');
    }).catch((err) => {
      console.error('Settings: loading memorized pages failed', err.response?.status ?? err.code ?? err);
      if (req === latest.current) setProgressLoad('error');
    });
  }, []);
  // Only for the numbers beside the review paces: without it they are left out
  // (and the fixed count is not pre-filled), so a failure is logged, not shown.
  const loadStats = useCallback(() => progressAPI.getTodayTasks()
    .then((res) => { setTodayStats(res.data.data.stats); })
    .catch((err) => reportLoadFailure(err, "today's review stats")), []);

  useEffect(() => {
    loadProgress();
    loadStats().then(() => progressAPI.checkIn()); // the read used to tick the streak itself
  }, [loadProgress, loadStats]);
  const reloadAll = () => { loadProgress(); loadStats(); };

  useEffect(() => {
    if (searchParams.get('edit') !== '1') return;
    setEditRequested(true);
    const next = new URLSearchParams(searchParams);
    next.delete('edit');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (editRequested && progressLoad === 'ready') {
      setEditRequested(false);
      setEditing(true);
    }
  }, [editRequested, progressLoad]);

  return (
    <PageShell width="max-w-3xl" bottomBar>
      <PageHeader title={t('settings.title')} />
      <Segmented
        full
        label={t('settings.title')}
        value={tab}
        onChange={(id) => setSearchParams({ tab: id }, { replace: true })}
        options={TABS.map(({ id, labelKey }) => ({ value: id, label: t(labelKey) }))}
        className="mb-5"
      />

      {tab === 'memorization' && (
        <PlanSettings
          progressLoad={progressLoad}
          onRetryLoad={loadProgress}
          onEditProgress={() => setEditing(true)}
          memorizedJuz={memorizedJuz}
          memorizedPages={memorizedPageNums}
          todayStats={todayStats}
        />
      )}
      {tab === 'profile' && <ProfileSettings onProgressReset={reloadAll} />}
      {tab === 'appearance' && <PreferencesSettings />}

      <EditProgressModal
        isOpen={editing}
        onClose={() => setEditing(false)}
        onSave={reloadAll}
        onRetryLoad={loadProgress}
        progressLoad={progressLoad}
        memorizedPageNums={memorizedPageNums}
        partialPages={partialPages}
      />
    </PageShell>
  );
}
