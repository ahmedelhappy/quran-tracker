import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DailyVerse, DayNews, StreakPill } from '../components/dashboard/DayNotes';
import ExtraCard from '../components/dashboard/ExtraCard';
import PlanSection from '../components/dashboard/PlanSection';
import ProgressCard from '../components/dashboard/ProgressCard';
import HowToMemorizeModal from '../components/HowToMemorizeModal';
import { TimerSummary } from '../components/timer/TimerSummary';
import TimeTool from '../components/timer/TimeTool';
import TodoList from '../components/todo/TodoList';
import TodoSummary from '../components/todo/TodoSummary';
import PageHeader from '../components/ui/PageHeader';
import PageShell from '../components/ui/PageShell';
import { TOTAL_PAGES } from '../data/quran';
import { useHardCount } from '../hooks/dashboard/useHardCount';
import { useTaskMarking } from '../hooks/dashboard/useTaskMarking';
import { useTodayPlan } from '../hooks/dashboard/useTodayPlan';
import { useAuth } from '../hooks/useAuth';
import { useGuidedTour } from '../hooks/useGuidedTour';
import { BELOW_LG, useMediaQuery } from '../hooks/useMediaQuery';
import { startDashboardTour } from '../services/tour/dashboardTour';

export default function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const today = useTodayPlan();
  const marking = useTaskMarking(today);
  const hard = useHardCount();
  const [guideOpen, setGuideOpen] = useState(false);
  // The timer and the to-do sit beside the plan on a wide screen, open. Below it on a narrower one
  // they are folded, so the page ends soon after the plan.
  const isNarrow = useMediaQuery(BELOW_LG);
  useGuidedTour({ ready: today.status !== 'loading' && !!today.plan, seenKey: 'seenDashboardTour', start: startDashboardTour });

  const { plan, status } = today;
  const stats = plan?.stats;
  const isHafiz = (stats?.totalMemorized ?? 0) >= TOTAL_PAGES;
  const isPaused = !isHafiz && user?.pauseNewMemorization === true;

  return (
    <PageShell>
      <PageHeader title={t('dashboard.greeting', { name: user?.name?.split(' ')[0] ?? '' })} titleClassName="text-xl sm:text-[1.75rem]" className="max-sm:flex-nowrap">
        <StreakPill days={stats?.currentStreak ?? user?.currentStreak ?? 0} />
      </PageHeader>
      <DayNews
        firstCycleComplete={plan?.firstCycleComplete}
        isHafiz={isHafiz && status !== 'loading'}
        lastActiveDate={user?.lastActiveDate}
        onResume={today.resumeNewPages}
      />

      {/* The plan first; everything else beside it on a wide screen, under it on a phone. */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem] gap-5 items-start">
        <PlanSection today={today} marking={marking} isHafiz={isHafiz} isPaused={isPaused} onGuide={() => setGuideOpen(true)} />

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1 items-start min-w-0">
          <ProgressCard
            className="md:col-span-2 lg:col-span-1"
            loading={status === 'loading'}
            total={stats?.totalMemorized ?? null}
            juzList={today.juzList}
            hard={hard}
          />
          {/* The same timer and the same list as in the reader's panel (services/timer/timerStore.js,
              services/todo/todoStore.js): what is started there goes on here. */}
          <ExtraCard
            title={t('timer.cardTitle')} summary={<TimerSummary />}
            storageKey="dashboardTimer" testId="dashboard-timer" name="dashboard timer"
          >
            <TimeTool />
          </ExtraCard>
          <ExtraCard
            key={`todo-${isNarrow}`} title={t('todo.cardTitle')} summary={<TodoSummary />} defaultOpen={!isNarrow}
            storageKey="dashboardTodo" testId="dashboard-todo" name="dashboard to-do"
          >
            <div className="flex flex-col max-h-80"><TodoList variant="card" /></div>
          </ExtraCard>
        </div>
      </div>

      <DailyVerse />
      <HowToMemorizeModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
    </PageShell>
  );
}
