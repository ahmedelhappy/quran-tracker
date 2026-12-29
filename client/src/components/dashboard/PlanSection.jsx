import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiHelpCircle } from 'react-icons/fi';
import { LuLeaf } from 'react-icons/lu';
import { useWeekPlan } from '../../hooks/dashboard/useWeekPlan';
import { utcDate } from '../../utils/dates';
import ErrorBoundary from '../ErrorBoundary';
import ErrorNotice, { RegionFallback } from '../ErrorNotice';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';
import Segmented from '../ui/Segmented';
import Skeleton from '../ui/Skeleton';
import { cardCls } from '../ui/styles';
import PlanSkeleton from './PlanSkeleton';
import TodayTasks from './TodayTasks';
import WeekPlan from './WeekPlan';

const DAYS_AHEAD = 7;

function Week({ plan, week }) {
  const { t } = useTranslation();
  const days = () => {
    if (week.loading) {
      return (
        <div className="py-4 space-y-5" aria-busy="true">
          {Array.from({ length: DAYS_AHEAD }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </div>
      );
    }
    if (!week.days) return <ErrorNotice className="my-3" message={t('dashboard.weekPlanError')} onRetry={week.open} />;
    return <WeekPlan today={plan} todayDate={utcDate()} days={week.days} />;
  };
  return <div className={`${cardCls} px-4 sm:px-6 py-1.5`}>{days()}</div>;
}

// The plan in whatever state it is: on its way, failed, the week, a day of rest, or the tasks.
function Plan({ view, week, today, marking, isHafiz, isPaused }) {
  const { t } = useTranslation();
  const { plan, status } = today;
  if (status === 'loading') return <PlanSkeleton />;
  if (status !== 'ready') {
    // "Check your connection" only when the request failed: a plan that came back but could not be
    // used won't load on a better connection either.
    const message = status === 'content' ? 'dashboard.tasksLoadErrorContent' : 'dashboard.tasksLoadError';
    return <ErrorNotice message={t(message)} onRetry={() => today.reload()} />;
  }
  if (view === 'week') return <Week plan={plan} week={week} />;
  if (plan?.isOffDay && !today.isRestDayWork) {
    return (
      <EmptyState className={cardCls} icon={LuLeaf} title={t('dashboard.restDay')} text={t('dashboard.restText')}>
        <Button variant="secondary" to="/library">{t('dashboard.openMushaf')}</Button>
        <Button variant="ghost" onClick={today.workOnRestDay}>{t('dashboard.memorizeAnyway')}</Button>
      </EmptyState>
    );
  }
  return <TodayTasks plan={plan} marking={marking} isHafiz={isHafiz} isPaused={isPaused} />;
}

// Today, or the week: the main column of the dashboard. A crash in it stays here (M-14): the
// progress, the timer and the to-do beside it keep working.
export default function PlanSection({ today, marking, isHafiz, isPaused, onGuide }) {
  const { t } = useTranslation();
  const [view, setView] = useState('today');
  const week = useWeekPlan();
  // Drawing the same day again would only crash again: it is read afresh.
  const readAfresh = () => {
    week.clear();
    if (view === 'week') week.reload();
    today.reload();
  };
  return (
    <section aria-label={t('dashboard.planLabel')} className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
        {/* Buttons that say which view is showing (M-12), not ARIA tabs, whose arrow keys these
            never had. */}
        <Segmented
          label={t('dashboard.viewLabel')}
          value={view}
          onChange={(next) => { setView(next); if (next === 'week') week.open(); }}
          options={[
            { value: 'today', label: t('dashboard.today') },
            { value: 'week', label: t('dashboard.thisWeek') },
          ]}
        />
        <Button variant="ghost" size="sm" icon={FiHelpCircle} className="-mx-3" onClick={onGuide}>{t('howTo.open')}</Button>
      </div>
      <ErrorBoundary name="dashboard tasks" onReset={readAfresh} fallback={({ reset }) => <RegionFallback onRetry={reset} />}>
        <Plan view={view} week={week} today={today} marking={marking} isHafiz={isHafiz} isPaused={isPaused} />
      </ErrorBoundary>
    </section>
  );
}
