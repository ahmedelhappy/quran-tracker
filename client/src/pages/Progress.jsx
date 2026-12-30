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

const NOTHING = { juz: [], coverage: [], all: {} };

const readProgress = async () => {
  const [memorized, estimate] = await Promise.all([readMemorized(), progressAPI.getEstimate()]);
  const { estimatedDays } = estimate.data.data;
  return {
    ...memorized,
    // The server's estimate, with the date it comes to.
    estimate: { ...estimate.data.data, finishOn: estimatedDays > 0 ? new Date(Date.now() + estimatedDays * DAY_MS) : null },
  };
};

const TABS = [{ value: 'overview', labelKey: 'progress.overview' }, { value: 'badges', labelKey: 'progress.badges' }];

// How far the memorizing has come: the whole of it at a glance, what is memorized, and when it came; or, on the
// other tab, the badges.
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
  // With nothing loaded the page is not drawn: it showed 0% and "604 pages remaining", which reads as the reader's
  // real progress (M-14).
  const isShown = isFirst || !!data;
  const { juz, coverage, all, estimate } = data ?? NOTHING;
  const { totalMemorized = 0, percentage = 0, memorizedByDate } = all;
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
          options={TABS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
        />
      </PageHeader>

      {failure && <ErrorNotice className="mb-4" onRetry={reload} message={failure === 'content' ? t('common.loadFailedContent') : undefined} />}

      {isShown && tab === 'overview' && (
        <div className="space-y-4">
          <Summary
            isLoading={isFirst}
            total={totalMemorized}
            percentage={Number(percentage)}
            juzComplete={juzCount}
            surahsComplete={surahCount}
            estimate={estimate}
            isPaused={user?.pauseNewMemorization === true}
          />
          <ProgressMap isLoading={isFirst} coverage={coverage} onEdit={() => setIsEditing(true)} canEdit={!isLoading} />
          <Activity isLoading={isFirst} byDate={memorizedByDate} />
        </div>
      )}
      {isShown && tab === 'badges' && (isFirst
        ? <Skeleton className="h-96 w-full" />
        : <Badges pages={totalMemorized} juz={juzCount} streak={user?.currentStreak ?? 0} />)}

      <EditProgressModal isOpen={isEditing} memorized={progress} onClose={() => setIsEditing(false)} />
    </PageShell>
  );
}
