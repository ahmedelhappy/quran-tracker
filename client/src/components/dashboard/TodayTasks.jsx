import { useTranslation } from 'react-i18next';
import { FiCheck, FiCheckCircle, FiPauseCircle } from 'react-icons/fi';
import { useKeptState } from '../../hooks/useKeptState';
import { taskKey } from '../../utils/taskLedger';
import InfoHint from '../InfoHint';
import Button from '../ui/Button';
import Disclosure from '../ui/Disclosure';
import ProgressBar from '../ui/ProgressBar';
import { cardCls } from '../ui/styles';
import TaskRow from './TaskRow';

// Reviews showing before "Show all". Each one ticked brings one more into view, so there are always
// this many left to do in front of the reader.
const REVIEWS_SHOWN = 5;

const asTasks = (pages, type) => (pages ?? []).map((page) => ({ ...page, type }));

// The rows of some tasks, tied to the marking of them (useTaskMarking).
const TaskList = ({ tasks, marking, isExtra = false, onAlreadyKnow }) => (
  <ul className="-ms-2.5">
    {tasks.map((task) => (
      <TaskRow
        key={taskKey(task)} task={task} isExtra={isExtra} {...marking.stateOf(task)}
        onComplete={marking.onComplete} onUndo={marking.onUndo} onAlreadyKnow={onAlreadyKnow}
      />
    ))}
  </ul>
);

const Caption = ({ children, className = 'mt-1' }) => <p className={`${className} text-caption text-muted`}>{children}</p>;

const Heading = ({ title, hint, tour, className = '' }) => (
  <div className={`flex items-center gap-1 ${className}`} data-tour={tour}>
    <h3 className="text-ui font-semibold text-ink">{title}</h3>
    <InfoHint text={hint} label={title} />
  </div>
);

const Note = ({ children }) => (
  <div className="my-1 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-subtle ps-4 pe-2 py-2">{children}</div>
);

// No new pages today says why: they are paused, yesterday's is still the one to work on, or there
// is simply none.
function NoNewPages({ isPaused, continuation }) {
  const { t } = useTranslation();
  if (isPaused) {
    return (
      <Note>
        <p className="inline-flex items-center gap-2 text-sm text-ink-2">
          <FiPauseCircle className="w-4 h-4 text-muted" aria-hidden="true" />
          {t('dashboard.pausedTitle')}
        </p>
        <Button variant="ghost" size="sm" className="-ms-3" to="/settings?tab=memorization">{t('dashboard.resumeMem')}</Button>
      </Note>
    );
  }
  if (continuation) {
    return (
      <Note>
        <p className="text-sm text-ink-2">{t('dashboard.continueHint', { page: continuation.pageNumber })}</p>
        <Button size="sm" to={`/library?page=${continuation.pageNumber}`}>{t('dashboard.memorize')}</Button>
      </Note>
    );
  }
  return <p className="py-1 text-ui text-muted">{t('dashboard.noNewToday')}</p>;
}

function NewPages({ tasks, marking, isPaused, continuation }) {
  const { t } = useTranslation();
  return (
    <div className="mt-5">
      <Heading title={t('dashboard.newMem')} hint={t('hints.newMem')} tour="new-mem" className="min-h-9" />
      {!isPaused && tasks.length > 0
        ? <TaskList tasks={tasks} marking={marking} onAlreadyKnow={marking.onAlreadyKnow} />
        : <NoNewPages isPaused={isPaused} continuation={continuation} />}
    </div>
  );
}

// Behind the heading's hint: what the word means, then why today has as many as it does (the newest
// pages every day, plus a share of the rest).
const reviewHint = (t, { cycleReviewTarget: cycle = 0, recentReviewTarget: recent = 0 }) => {
  const parts = {
    cycle: cycle > 0 && t('hints.reviewCycleOnly', { count: cycle }),
    recent: recent > 0 && t('hints.reviewRecentOnly', { count: recent }),
  };
  const breakdown = parts.cycle && parts.recent ? t('hints.reviewBoth', parts) : parts.cycle || parts.recent;
  return breakdown ? `${t('hints.review')} ${t('hints.reviewToday', { breakdown })}` : t('hints.review');
};

function Reviews({ recent, cycle, marking, stats, className }) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useKeptState('all-reviews', false);
  const tasks = [...recent, ...cycle];
  const left = tasks.filter((task) => !marking.isDone(task));
  const cut = REVIEWS_SHOWN + marking.reviewsTicked;
  const shown = new Set(showAll ? tasks : tasks.slice(0, cut));
  const isShown = (task) => shown.has(task);
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2 min-h-9">
        <Heading title={t('dashboard.review')} hint={reviewHint(t, stats)} tour="review" />
        {left.length > 2 && (
          <Button variant="ghost" size="sm" icon={FiCheck} loading={marking.markingAll} onClick={() => marking.completeAll(left)}>
            {t('dashboard.markAll')}
          </Button>
        )}
      </div>
      {recent.length > 0 && cycle.length > 0 ? (
        <>
          <Caption>{t('dashboard.recentGroup')}</Caption>
          <TaskList tasks={recent.filter(isShown)} marking={marking} />
          {cycle.some(isShown) && (
            <>
              <Caption className="mt-2">{t('dashboard.cycleGroup')}</Caption>
              <TaskList tasks={cycle.filter(isShown)} marking={marking} />
            </>
          )}
        </>
      ) : <TaskList tasks={tasks.filter(isShown)} marking={marking} />}
      {cut < tasks.length && (
        <Button variant="ghost" size="sm" className="mt-1 -ms-3" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? t('dashboard.showLess') : t('dashboard.showAll', { count: tasks.length })}
        </Button>
      )}
    </div>
  );
}

// Past today's plan: an offer, folded.
function WantMore({ newTasks, reviews, marking }) {
  const { t } = useTranslation();
  if (!newTasks.length && !reviews.length) return null;
  return (
    <Disclosure title={t('dashboard.wantMore')} level={3} className="mt-4 pt-1 border-t border-line" bodyClassName="pb-2">
      {newTasks.length > 0 && (
        <>
          <Caption>{t('dashboard.memorizeMore')}</Caption>
          <TaskList tasks={newTasks} marking={marking} isExtra />
        </>
      )}
      {reviews.length > 0 && (
        <>
          <Caption className="mt-2">{t('dashboard.reviewMore')}</Caption>
          <TaskList tasks={reviews} marking={marking} />
        </>
      )}
    </Disclosure>
  );
}

function Tally({ done, total }) {
  const { t } = useTranslation();
  const text = t('dashboard.doneOf', { done, total });
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-base sm:text-lg font-semibold text-ink">{t('dashboard.planLabel')}</h2>
        {total > 0 && <p role="status" className="text-sm text-ink-2 tabular-nums">{text}</p>}
      </div>
      {total > 0 && <ProgressBar className="h-1.5 mt-2.5" value={done} max={total} label={t('dashboard.planLabel')} text={text} />}
    </>
  );
}

function AllDone() {
  const { t } = useTranslation();
  return (
    <div className="mt-4 flex items-center gap-3 rounded-xl bg-brand-soft px-4 py-3">
      <FiCheckCircle className="w-5 h-5 shrink-0 text-brand-ink" aria-hidden="true" />
      <p className="text-ui text-ink"><span className="font-semibold">{t('dashboard.allDone')}</span>{' '}{t('dashboard.comeBack')}</p>
    </div>
  );
}

// Today's plan as lists to tick off: what is new, what to review, and more for whoever is done.
export default function TodayTasks({ plan, marking, isHafiz, isPaused }) {
  const stats = plan?.stats ?? {};
  const newTasks = asTasks(plan?.newPages, 'new');
  const recent = asTasks(plan?.recentReviewPages, 'review');
  const cycle = asTasks(plan?.reviewPages, 'review');
  const left = [...newTasks, ...recent, ...cycle].filter((task) => !marking.isDone(task)).length;

  // What was already done when the plan loaded, plus what is ticked here. A half page is one task,
  // hence the rounding up.
  const doneBefore = Math.ceil(stats.newPagesCompletedToday ?? 0) + (stats.reviewsCompletedToday ?? 0);
  const total = doneBefore + newTasks.length + recent.length + cycle.length;
  const allDone = left === 0 && (marking.hasDone || !!stats.todayComplete);
  const showsNew = newTasks.length > 0 || !allDone;

  return (
    <div className={`${cardCls} px-4 sm:px-6 pt-4 sm:pt-5 pb-3`}>
      <Tally done={total - left} total={total} />
      {allDone && <AllDone />}
      {!isHafiz && showsNew && (
        <NewPages
          tasks={newTasks}
          marking={marking}
          isPaused={isPaused}
          continuation={stats.targetNewPages === 0 ? plan.continuationPage : null}
        />
      )}
      {recent.length + cycle.length > 0 && (
        <Reviews recent={recent} cycle={cycle} marking={marking} stats={stats} className={showsNew ? 'mt-4 pt-4 border-t border-line' : 'mt-5'} />
      )}
      {allDone && (
        <WantMore newTasks={isHafiz ? [] : asTasks(plan.extraNewPages, 'new')} reviews={asTasks(plan.extraReviewPages, 'review')} marking={marking} />
      )}
    </div>
  );
}
