import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import EditProgressModal from '../components/settings/EditProgressModal';
import PlanSettings from '../components/settings/PlanSettings';
import PreferencesSettings from '../components/settings/PreferencesSettings';
import ProfileSettings from '../components/settings/ProfileSettings';
import PageHeader from '../components/ui/PageHeader';
import PageShell from '../components/ui/PageShell';
import Segmented from '../components/ui/Segmented';
import { useLoad } from '../hooks/useLoad';
import { progressAPI } from '../services/api';
import { readMemorized } from '../services/memorized';

// The page's three parts, by their names in the address. The names are older than
// the page's present shape and other places link to them (the assistant, the
// Progress page), so they stay; "help" was once a part of its own.
const TABS = [
  { id: 'memorization', labelKey: 'settings.plan' },
  { id: 'profile', labelKey: 'settings.profile' },
  { id: 'appearance', labelKey: 'settings.preferences' },
];
const RENAMED = { help: 'appearance' };

const readStats = () => progressAPI.getTodayTasks().then((res) => res.data.data.stats);

// Whether the page was opened to edit (?edit=1, the Progress page's Edit). Taken out of the address at
// once, so a reload or Back does not open the editor again.
const useEditAsked = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [isAsked] = useState(searchParams.get('edit') === '1');
  useEffect(() => {
    if (searchParams.get('edit') !== '1') return;
    const next = new URLSearchParams(searchParams);
    next.delete('edit');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);
  return isAsked;
};

export default function Settings() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const asked = searchParams.get('tab');
  // An address that names no part (or one that is gone) opens the first.
  const tab = TABS.find(({ id }) => id === (RENAMED[asked] ?? asked))?.id ?? TABS[0].id;

  // The editor starts from the memorized pages, so it opens once they are in: a failed read used to
  // open it on "nothing memorized", ready to be saved (H-02).
  const memorized = useLoad(readMemorized, 'the memorized pages');
  const [isEditing, setIsEditing] = useState(useEditAsked());
  // Only for the numbers beside the review paces: without them those are left out (and the fixed count
  // is not pre-filled).
  const stats = useLoad(readStats, "today's review stats");
  useEffect(() => { progressAPI.checkIn(); }, []); // reading the day's tasks once kept the streak by itself

  return (
    <PageShell width="max-w-3xl">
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
        <PlanSettings memorized={memorized} todayStats={stats.data} onEditProgress={() => setIsEditing(true)} />
      )}
      {tab === 'profile' && <ProfileSettings onProgressReset={() => { memorized.reload(); stats.reload(); }} />}
      {tab === 'appearance' && <PreferencesSettings />}

      <EditProgressModal
        isOpen={isEditing}
        memorized={{ ...memorized, reload: () => { memorized.reload(); stats.reload(); } }}
        onClose={() => setIsEditing(false)}
      />
    </PageShell>
  );
}
