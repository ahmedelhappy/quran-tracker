import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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
import { SURAH_PAGES } from '../data/surahPages';
import { useAuth } from '../hooks/useAuth';
import { useLoad } from '../hooks/useLoad';
import { progressAPI } from '../services/api';
import { readMemorized } from '../services/memorized';
import { DAY_MS } from '../utils/dates';
import { coverageOf, surahOrdRange } from '../utils/unitRanges';

const NOTHING = { juz: [], coverage: [], all: { totalMemorized: 0, percentage: 0 } };

const readProgress = async () => {
  const [memorized, estimate] = await Promise.all([readMemorized(), progressAPI.getEstimate()]);
  const { estimatedDays } = estimate.data.data;
  return {
    ...memorized,
    // The server's estimate, with the date it comes to.
    estimate: { ...estimate.data.data, finishOn: estimatedDays > 0 ? new Date(Date.now() + estimatedDays * DAY_MS) : null },
  };
};

export default function Progress() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') === 'badges' ? 'badges' : 'overview';
  const [isEditing, setIsEditing] = useState(false);

  const progress = useLoad(readProgress, 'progress');
  const { data, isLoading, failure, reload } = progress;
  // What is on screen stays while it is read again; only the first load shows blocks.
  const isFirst = isLoading && !data;
  const { juz, coverage, all, estimate } = data ?? NOTHING;
  const juzCount = juz.filter(({ isComplete }) => isComplete).length;
  const surahCount = useMemo(
    () => SURAH_PAGES.filter(({ number }) => coverageOf(coverage, surahOrdRange(number)) === 'full').length,
    [coverage],
  );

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

      {/* With nothing loaded the page below is not drawn: it showed 0% and "604 pages remaining", which
          reads as the reader's real progress (M-14). */}
      {failure && <ErrorNotice className="mb-4" onRetry={reload} message={failure === 'content' ? t('common.loadFailedContent') : undefined} />}

      {tab === 'overview' && (data || isFirst) && (
        <div className="space-y-4">
          <Summary
            loading={isFirst}
            total={all.totalMemorized ?? 0}
            percentage={Number(all.percentage ?? 0)}
            juzComplete={juzCount}
            surahsComplete={surahCount}
            estimate={estimate}
            paused={user?.pauseNewMemorization === true}
          />
          <ProgressMap loading={isFirst} coverage={coverage} onEdit={() => setIsEditing(true)} canEdit={!!data && !isLoading} />
          <Activity loading={isFirst} byDate={all.memorizedByDate} />
        </div>
      )}
      {tab === 'badges' && isFirst && <Skeleton className="h-96 w-full" />}
      {tab === 'badges' && data && <Badges pages={all.totalMemorized ?? 0} juz={juzCount} streak={user?.currentStreak ?? 0} />}

      <EditProgressModal isOpen={isEditing} memorized={progress} onClose={() => setIsEditing(false)} />
    </PageShell>
  );
}
