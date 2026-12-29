import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { progressAPI } from '../services/api';
import { SURAH_PAGES } from '../data/surahPages';
import { DAY_MS } from '../utils/dates';
import { reportLoadFailure } from '../utils/reportError';
import { coverageFromProgress, coverageOf, surahOrdRange } from '../utils/unitRanges';
import ErrorNotice from '../components/ErrorNotice';
import Activity from '../components/progress/Activity';
import Badges from '../components/progress/Badges';
import ProgressMap from '../components/progress/ProgressMap';
import Summary from '../components/progress/Summary';
import EditProgressModal from '../components/settings/EditProgressModal';
import PageHeader from '../components/ui/PageHeader';
import PageShell from '../components/ui/PageShell';
import Segmented from '../components/ui/Segmented';
import Skeleton from '../components/ui/Skeleton';

const NONE = [];

export default function Progress() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'badges' ? 'badges' : 'overview';

  const [data, setData] = useState(null); // { all, juz, estimate }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null); // null | 'request' | 'content' (reportLoadFailure)
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [juz, all, estimate] = await Promise.all([
        progressAPI.getJuzProgress(),
        progressAPI.getAllProgress(),
        progressAPI.getEstimate(),
      ]);
      const { estimatedDays } = estimate.data.data;
      setData({
        juz: juz.data.data,
        all: all.data.data,
        estimate: { ...estimate.data.data, finishOn: estimatedDays > 0 ? new Date(Date.now() + estimatedDays * DAY_MS) : null },
      });
    } catch (err) {
      setError(reportLoadFailure(err, 'progress'));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // What is on screen stays while a reload runs; only the first load shows blocks.
  const first = loading && !data;
  const memorizedPages = data?.all.memorizedPages ?? NONE;
  const partialPages = data?.all.partialPages ?? NONE;
  const total = data?.all.totalMemorized ?? 0;
  const juzComplete = (data?.juz ?? NONE).filter((j) => j.isComplete).length;
  const surahsComplete = useMemo(() => {
    const coverage = coverageFromProgress(memorizedPages, partialPages);
    return SURAH_PAGES.filter((s) => coverageOf(coverage, surahOrdRange(s.number)) === 'full').length;
  }, [memorizedPages, partialPages]);

  return (
    <PageShell width="max-w-4xl">
      <PageHeader title={t('progress.title')}>
        <Segmented
          label={t('progress.title')}
          value={tab}
          onChange={(next) => setSearchParams(next === 'badges' ? { tab: next } : {}, { replace: true })}
          options={[{ value: 'overview', label: t('progress.overview') }, { value: 'badges', label: t('progress.badges') }]}
        />
      </PageHeader>

      {/* With nothing loaded the page below is not drawn: it showed 0% and "604
          pages remaining", which reads as the reader's real progress (M-14).
          "Check your connection" only when the request failed (reportLoadFailure). */}
      {error && !loading && <ErrorNotice className="mb-4" onRetry={load} message={error === 'content' ? t('common.loadFailedContent') : undefined} />}

      {(data || first) && (tab === 'overview' ? (
        <div className="space-y-4">
          <Summary
            loading={first}
            total={total}
            percentage={Number(data?.all.percentage ?? 0)}
            juzComplete={juzComplete}
            surahsComplete={surahsComplete}
            estimate={data?.estimate}
            paused={user?.pauseNewMemorization === true}
          />
          <ProgressMap loading={first} memorizedPages={memorizedPages} partialPages={partialPages} onEdit={() => setEditing(true)} canEdit={!!data && !loading} />
          <Activity loading={first} byDate={data?.all.memorizedByDate} />
        </div>
      ) : first ? <Skeleton className="h-96 w-full" /> : (
        <Badges pages={total} juz={juzComplete} streak={user?.currentStreak ?? 0} />
      ))}

      {data && (
        <EditProgressModal
          isOpen={editing}
          onClose={() => setEditing(false)}
          onSave={load}
          onRetryLoad={load}
          progressLoad={loading ? 'loading' : error ? 'error' : 'ready'}
          memorizedPageNums={memorizedPages}
          partialPages={partialPages}
        />
      )}
    </PageShell>
  );
}
