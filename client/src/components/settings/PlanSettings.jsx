import { useTranslation } from 'react-i18next';
import { usePlanForm } from '../../hooks/usePlanForm';
import { joinParts, round1 } from '../../utils/formatNumber';
import ErrorNotice from '../ErrorNotice';
import PagesPerDay from '../plan/PagesPerDay';
import PracticeDays from '../plan/PracticeDays';
import ReviewPace from '../plan/ReviewPace';
import StartFrom from '../plan/StartFrom';
import Button from '../ui/Button';
import Card from '../ui/Card';
import AdvancedPlan from './AdvancedPlan';
import SaveBar from './SaveBar';

const NONE = [];

// How much is memorized, and the way to change it.
function MemorizedCard({ memorized: { data, isLoading, failure, reload }, total, onEdit }) {
  const { t, i18n } = useTranslation();
  const inWords = () => {
    if (isLoading) return t('common.loading');
    if (!(total > 0)) return t('settings.nothingYet');
    const juzCount = data.juz.filter(({ isComplete }) => isComplete).length;
    return joinParts([t('units.pages', { count: round1(total) }), t('settings.juzComplete', { count: juzCount })], i18n.language === 'ar');
  };
  return (
    <Card
      title={t('settings.priorMem')}
      action={(
        <Button variant="secondary" size="sm" onClick={onEdit} disabled={isLoading || !!failure} loading={isLoading}>
          {t('settings.editProgress')}
        </Button>
      )}
    >
      {failure
        ? <ErrorNotice message={t('settings.progressLoadFailed')} onRetry={reload} />
        : <p className="-mt-2 text-ui text-ink-2">{inWords()}</p>}
    </Card>
  );
}

// The Plan tab.
//   memorized    what is memorized, as loaded (hooks/useLoad.js over services/memorized.js)
//   todayStats   the server's numbers for today, null while they are not known
export default function PlanSettings({ memorized, todayStats, onEditProgress }) {
  const { t } = useTranslation();
  const { plan, set, round, isChanged, isSaving, save, startOver } = usePlanForm();
  const memorizedPages = memorized.data?.pages ?? NONE;

  const choosePace = (pace) => {
    // A fixed count starts at what the pace gives today. Unknown (today's stats did not load): the
    // count stays as it is, since a made-up 5 could be far from the reader's load (M-14).
    const load = todayStats?.dailyReviewTarget;
    const isNewlyFixed = pace === 'fixed' && plan.pace !== 'fixed';
    set({ pace, ...(isNewlyFixed && load != null && { count: Math.max(0, load) }) });
  };

  return (
    <div className="space-y-4">
      <MemorizedCard memorized={memorized} total={todayStats?.totalMemorized ?? memorizedPages.length} onEdit={onEditProgress} />
      <Card title={t('plan.pagesTitle')}>
        <PagesPerDay key={round} value={plan.pages} onChange={(pages) => set({ pages })} />
      </Card>
      <Card title={t('plan.daysTitle')} hint={t('settings.daysHint')}>
        <PracticeDays offDays={plan.offDays} onChange={(offDays) => set({ offDays })} />
      </Card>
      <Card title={t('plan.reviewTitle')} hint={t('plan.reviewHint')}>
        <ReviewPace
          pace={plan.pace}
          count={plan.count}
          min={0}
          memorized={todayStats?.totalMemorized}
          onPace={choosePace}
          onCount={(count) => set({ count })}
        />
      </Card>
      <Card title={t('plan.startTitle')} hint={t('settings.startHint')}>
        <StartFrom direction={plan.direction} startPage={plan.startPage} onChange={set} />
      </Card>
      <AdvancedPlan plan={plan} set={set} memorizedPages={memorizedPages} />
      <SaveBar show={isChanged} saving={isSaving} onSave={save} onDiscard={startOver} />
    </div>
  );
}
