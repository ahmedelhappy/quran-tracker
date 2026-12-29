import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiCheckCircle, FiHelpCircle, FiPauseCircle, FiZap } from 'react-icons/fi';
import { LuLeaf } from 'react-icons/lu';
import { useAuth } from '../hooks/useAuth';
import { useFmtNum } from '../hooks/useFmtNum';
import { useKeptState } from '../hooks/useKeptState';
import { useToast } from '../hooks/useToast';
import { useMediaQuery, BELOW_LG } from '../hooks/useMediaQuery';
import { reportLoadFailure } from '../utils/reportError';
import { progressAPI, authAPI, annotationsAPI } from '../services/api';
import InfoHint from '../components/InfoHint';
import HowToMemorizeModal from '../components/HowToMemorizeModal';
import ErrorBoundary from '../components/ErrorBoundary';
import ErrorNotice, { RegionFallback } from '../components/ErrorNotice';
import { startDashboardTour } from '../components/dashboardTour';
import TimeTool, { TimerSummary } from '../components/TimeTool';
import TodoList, { TodoSummary } from '../components/TodoList';
import PageShell from '../components/ui/PageShell';
import PageHeader from '../components/ui/PageHeader';
import Button from '../components/ui/Button';
import Disclosure from '../components/ui/Disclosure';
import EmptyState from '../components/ui/EmptyState';
import ProgressBar from '../components/ui/ProgressBar';
import Segmented from '../components/ui/Segmented';
import Skeleton from '../components/ui/Skeleton';
import { cardCls } from '../components/ui/styles';
import ProgressCard from '../components/dashboard/ProgressCard';
import TaskRow from '../components/dashboard/TaskRow';
import WeekPlan from '../components/dashboard/WeekPlan';
import { getDailyVerse } from '../services/dailyVerse';
import { storage } from '../utils/safeStorage';

const dayOfYear = () => {
  const now = new Date();
  return Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
};

// One key per TASK. On a half-page plan the two halves of a page are two tasks
// (today's half, and the other half offered under "Want more?"); keyed by page
// alone, finishing one showed the other as "Done" without recording it (H-03).
const taskKey = (type, pageNumber, segment) =>
  type === 'new' ? `new-${pageNumber}-${segment?.fromVerseKey ?? 'full'}` : `review-${pageNumber}`;
// Stands for a page's latest completion when it was not recorded by this
// screen (see canUndo); never a real task's key.
const LATEST_UNKNOWN = 'latest-unknown';

// How many tasks "Mark all" sends at once. A Hafiz can have 87 reviews in a day:
// all of them at the same moment is a burst the server's rate limit would refuse.
const MARK_ALL_AT_ONCE = 4;
// Reviews showing before "Show all". Each one ticked brings one more into view, so
// there are always this many left to do in front of the reader.
const REVIEWS_SHOWN = 5;

// Runs `job` over `items` a few at a time; resolves to the items it worked for.
const inBatches = async (items, job) => {
  const queue = [...items];
  const ok = [];
  await Promise.all(Array.from({ length: MARK_ALL_AT_ONCE }, async () => {
    while (queue.length) {
      const item = queue.shift();
      if (await job(item)) ok.push(item);
    }
  }));
  return ok;
};

// The per-Juz progress list. The progress card reads it in the page's own render,
// above every error boundary, so a reply that is not a list of Juz entries would
// take the whole dashboard down: it is refused here and fails the load instead
// (the tasks then show their error with Retry).
const juzListFrom = (res) => {
  const list = res.data?.data;
  if (!Array.isArray(list) || !list.every((j) => j != null && typeof j === 'object')) {
    throw new Error('Unexpected Juz progress payload');
  }
  return list;
};

// Stands in for the plan while it loads, at about the size it will have, so the
// page under it does not jump.
const PlanSkeleton = () => (
  <div className={`${cardCls} px-4 sm:px-6 pt-5 pb-6`} aria-hidden="true">
    <div className="flex justify-between"><Skeleton className="h-6 w-44" /><Skeleton className="h-5 w-24" /></div>
    <Skeleton className="h-1.5 w-full mt-3" />
    <Skeleton className="h-5 w-36 mt-7 mb-4" />
    {[0, 1].map((i) => (
      <div key={i} className="flex items-center gap-3 mb-4">
        <Skeleton className="h-6 w-6 rounded-full" />
        <Skeleton className="h-10 grow" />
      </div>
    ))}
    <Skeleton className="h-5 w-24 mt-8 mb-4" />
    {[0, 1, 2, 3, 4].map((i) => (
      <div key={i} className="flex items-center gap-3 mb-4">
        <Skeleton className="h-6 w-6 rounded-full" />
        <Skeleton className="h-7 grow" />
      </div>
    ))}
  </div>
);

// No new page today: yesterday's is still the one to work on.
const ContinuationNote = ({ page }) => {
  const { t } = useTranslation();
  return (
    <div className="my-1 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-subtle ps-4 pe-2 py-2">
      <p className="text-sm text-ink-2">{t('dashboard.continueHint', { page: page.pageNumber })}</p>
      <Button size="sm" to={`/library?page=${page.pageNumber}`}>{t('dashboard.memorize')}</Button>
    </div>
  );
};

// A card beside the plan that folds: its name, and what matters of it on the same
// line while it is folded. It opens the way it was left on this device
// (`storageKey`); `defaultOpen` is for before that. A crash inside it stays inside it.
const ExtraCard = ({ title, summary, storageKey, defaultOpen = false, testId, name, children }) => {
  const [open, setOpen] = useState(() => {
    const left = storage.get(storageKey);
    return left === null ? defaultOpen : left === '1';
  });
  return (
    <Disclosure
      title={title}
      summary={open ? null : summary}
      open={open}
      onOpenChange={(next) => { setOpen(next); storage.set(storageKey, next ? '1' : '0'); }}
      className={cardCls}
      titleClassName="text-base sm:text-lg"
      buttonClassName="px-4 sm:px-6 min-h-14 sm:min-h-16 rounded-2xl"
      bodyClassName="px-4 sm:px-6 pb-4 sm:pb-5"
      data-testid={testId}
    >
      <ErrorBoundary name={name} fallback={({ reset }) => <RegionFallback variant="inline" onRetry={reset} />}>
        {children}
      </ErrorBoundary>
    </Disclosure>
  );
};

export default function Dashboard() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [juzData, setJuzData] = useState([]);
  const [loading, setLoading] = useState(true);
  // Today's plan could not be loaded: the tasks show an error and Retry. It used
  // to fall through to "no new pages today" — wrong news about the reader's day.
  const [loadError, setLoadError] = useState(null); // null | 'request' | 'content' (reportLoadFailure)
  const [howToOpen, setHowToOpen] = useState(false);
  const tourRef = useRef(null);
  const tourTimeoutRef = useRef(null);
  const tourCheckedRef = useRef(false);
  // Keyed per TASK (see taskKey): both halves of one page are separate tasks.
  const [completedKeys, setCompletedKeys] = useState(new Set());
  const [markingKeys, setMarkingKeys] = useState(new Set());
  // page -> the keys of its 'new' tasks completed here, oldest first (see canUndo).
  const [newDoneOrder, setNewDoneOrder] = useState(() => new Map());
  const [cycleBannerDismissed, setCycleBannerDismissed] = useState(false);
  const [showAllReview, setShowAllReview] = useKeptState('all-reviews', false);
  const [reviewsTicked, setReviewsTicked] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const [weekData, setWeekData] = useState(null);
  const [weekLoading, setWeekLoading] = useState(false);
  const [view, setView] = useState('today'); // 'today' | 'week'
  const [isOverrideDay, setIsOverrideDay] = useState(false);
  // The user's "hard" annotations, summarised for the chip that links into the
  // Library at the first hard verse/page.
  const [hardInfo, setHardInfo] = useState({ count: 0, firstPage: null });

  const quotes = t('dashboard.quotes', { returnObjects: true });
  const quote = quotes[dayOfYear() % quotes.length];
  // The timer and the to-do sit beside the plan on a wide screen, open. Below it
  // on a narrower one they are folded, so the page ends soon after the plan.
  const isNarrow = useMediaQuery(BELOW_LG);
  const todayDateString = new Date().toISOString().split('T')[0];

  // Today's motivational verse from the Qur'an API, in the current UI language
  // (Arabic text for AR, English translation for EN — never cross-translated).
  // Falls back to the curated `quote` above when the API is unreachable.
  const [dailyVerse, setDailyVerse] = useState(null);
  useEffect(() => {
    let alive = true;
    setDailyVerse(null);
    getDailyVerse(i18n.language)
      .then((v) => { if (alive) setDailyVerse(v); })
      .catch(() => { if (alive) setDailyVerse(null); });
    return () => { alive = false; };
  }, [i18n.language]);

  // Today's plan loads on mount, and again from the error's Retry (or the rest
  // day's "memorize anyway", with ignoreOffDay). Nothing it depends on changes
  // with the language, so a language switch never refetches the plan.
  // `aliveRef` drops a result that lands after the dashboard has gone.
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);
  const loadToday = useCallback(async (ignoreOffDay = false) => {
    setLoading(true);
    setLoadError(null);
    try {
      const [taskRes, juzRes] = await Promise.all([
        progressAPI.getTodayTasks(ignoreOffDay ? { ignoreOffDay: 'true' } : undefined),
        progressAPI.getJuzProgress(),
      ]);
      progressAPI.checkIn(ignoreOffDay);
      if (!aliveRef.current) return;
      const juzList = juzListFrom(juzRes);
      setData(taskRes.data.data);
      setJuzData(juzList);
    } catch (err) {
      const kind = reportLoadFailure(err, "today's plan");
      if (aliveRef.current) setLoadError(kind);
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, []);
  useEffect(() => { loadToday(); }, [loadToday]);

  // The hard-annotations summary loads independently — it never blocks the tasks.
  // The chip is an extra (nothing is missing from the day without it), so a
  // failure is only logged, and the chip stays hidden.
  useEffect(() => {
    annotationsAPI.listByKind('hard').then((res) => {
      const list = res.data?.data ?? [];
      setHardInfo(list.length
        ? { count: list.length, firstPage: Math.min(...list.map((a) => a.pageNumber)) }
        : { count: 0, firstPage: null });
    }).catch((err) => reportLoadFailure(err, 'the hard-verses count'));
  }, []);

  // The guided tour runs once, on the first visit (a localStorage flag), and
  // whenever `?tour=1` asks for it (Settings → Replay). It waits for a short timer,
  // so the dashboard has painted before anything is spotlighted. The guard latches
  // only once the timer fires, and the cleanup here just cancels a *pending* one:
  // `data` changing again (a tick, or StrictMode's second fetch) re-runs this
  // effect, and must not tear a running tour down. Unmounting does, below.
  useEffect(() => {
    if (loading || !data || tourCheckedRef.current) return undefined;
    tourTimeoutRef.current = setTimeout(() => {
      tourCheckedRef.current = true;
      const asked = searchParams.get('tour') === '1';
      if (asked) {
        const next = new URLSearchParams(searchParams);
        next.delete('tour');
        setSearchParams(next, { replace: true });
      }
      if (!asked && storage.get('seenDashboardTour')) return;
      tourRef.current = startDashboardTour({
        t,
        onDone: () => { storage.set('seenDashboardTour', '1'); tourRef.current = null; },
      }) ?? null;
    }, 350);
    return () => clearTimeout(tourTimeoutRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, data]);

  // Tear down the tour only when the dashboard actually unmounts (e.g. the user
  // navigates away mid-walkthrough), so it isn't left orphaned over the next page.
  useEffect(() => () => {
    tourRef.current?.destroy?.();
    tourRef.current = null;
  }, []);

  const fetchWeekPlan = async () => {
    setWeekLoading(true);
    try {
      const res = await progressAPI.getWeekPlan();
      setWeekData(res.data.data);
    } catch (err) {
      reportLoadFailure(err, 'the week plan'); // the list says so, with Retry (below)
    } finally {
      setWeekLoading(false);
    }
  };
  const loadWeekPlan = () => {
    if (weekData || weekLoading) return;
    fetchWeekPlan();
  };

  // Retry after the tasks crashed (M-14). Drawing the same data again would only
  // crash again, so the day is fetched afresh: today's plan, the week if that view
  // is showing.
  const reloadTasks = () => {
    setWeekData(null);
    if (view === 'week') fetchWeekPlan();
    loadToday(isOverrideDay);
  };

  const pushNewDone = (pageNumber, key) => setNewDoneOrder(prev => {
    const next = new Map(prev);
    next.set(pageNumber, [...(next.get(pageNumber) ?? []).filter(k => k !== key), key]);
    return next;
  });
  // Undo is offered on a page's MOST RECENT 'new' completion only. The server's
  // undo takes back the page's latest 'new' (it restores the snapshot that
  // completion saved) and cannot be told which half: with both halves of a page
  // done here, undoing the earlier one would really remove the later one. So
  // the earlier half shows "Done" without Undo until the later one is undone.
  // Reviews are whole-page and each has its own snapshot. LATEST_UNKNOWN on top
  // of a page's list means its latest completion is not one made here.
  const canUndo = (type, pageNumber, key) => {
    if (type !== 'new') return true;
    const keys = newDoneOrder.get(pageNumber);
    return !keys || keys[keys.length - 1] === key;
  };
  const taskState = (type, pageNumber, segment) => {
    const key = taskKey(type, pageNumber, segment);
    return { done: completedKeys.has(key), busy: markingKeys.has(key), canUndo: canUndo(type, pageNumber, key) };
  };

  // Records one task. Resolves to true when it is done, false when it failed and
  // null when there was nothing to do (a second press while the first is out).
  // It shows no message: the row and the count say it, and what a failure or a
  // whole list says is up to the caller.
  const complete = async (pageNumber, type, segment) => {
    const key = taskKey(type, pageNumber, segment);
    if (markingKeys.has(key) || completedKeys.has(key)) return null;
    setMarkingKeys(prev => new Set(prev).add(key));
    try {
      // segment is only ever present on a half-page plan's daily task — it
      // tells the server to record just that verse range instead of the whole page.
      const res = await progressAPI.markComplete(segment ? { pageNumber, type, segment } : { pageNumber, type });
      setCompletedKeys(prev => new Set(prev).add(key));
      if (type === 'new') pushNewDone(pageNumber, key);
      // The day's first completion is what starts (or extends) the streak — show
      // it in the chip now, as undo does on the way back, not after a reload.
      const newStreak = res.data?.data?.newStreak;
      if (newStreak !== undefined) {
        setData(prev => prev ? { ...prev, stats: { ...prev.stats, currentStreak: newStreak } } : prev);
      }
      return true;
    } catch (err) {
      // The page is already memorized — typically a retried request whose
      // first attempt did land, or a mark from another tab. The task is done.
      if (type === 'new' && err.response?.status === 409 && err.response.data?.code === 'ALREADY_MEMORIZED') {
        setCompletedKeys(prev => new Set(prev).add(key));
        // Which completion the server holds as the page's latest is unknown
        // here (this half's lost reply, the other half from another tab, the
        // whole page from the Library), and Undo would take back THAT one. So
        // no half of this page offers Undo: one that did could remove the
        // other half on the server while the screen showed the opposite.
        pushNewDone(pageNumber, key);
        pushNewDone(pageNumber, LATEST_UNKNOWN);
        return true;
      }
      return false;
    } finally {
      setMarkingKeys(prev => { const s = new Set(prev); s.delete(key); return s; });
    }
  };

  const markComplete = async (pageNumber, type, segment) => {
    const ok = await complete(pageNumber, type, segment);
    if (ok === false) showToast(t('dashboard.failedMark'), 'error');
    else if (ok && type === 'review') setReviewsTicked(n => n + 1);
  };

  // Takes one completion back; true when the server did.
  const undo = async (pageNumber, type, segment) => {
    const key = taskKey(type, pageNumber, segment);
    try {
      const res = await progressAPI.uncomplete({ pageNumber, type });
      setCompletedKeys(prev => { const s = new Set(prev); s.delete(key); return s; });
      if (type === 'new') {
        setNewDoneOrder(prev => {
          const next = new Map(prev);
          const keys = (next.get(pageNumber) ?? []).filter(k => k !== key);
          if (keys.length) next.set(pageNumber, keys); else next.delete(pageNumber);
          return next;
        });
      }
      // The server may have just restored the streak (this was the day's last
      // completion) — reflect that in the stats chip without a full refetch.
      const restoredStreak = res.data?.data?.currentStreak;
      if (restoredStreak !== undefined) {
        setData(prev => prev ? { ...prev, stats: { ...prev.stats, currentStreak: restoredStreak } } : prev);
      }
      return true;
    } catch {
      return false;
    }
  };

  const undoComplete = async (pageNumber, type, segment) => {
    if (!canUndo(type, pageNumber, taskKey(type, pageNumber, segment))) return;
    setMarkingKeys(prev => new Set(prev).add(taskKey(type, pageNumber, segment)));
    const ok = await undo(pageNumber, type, segment);
    setMarkingKeys(prev => { const s = new Set(prev); s.delete(taskKey(type, pageNumber, segment)); return s; });
    if (!ok) showToast(t('dashboard.failedUndo'), 'error');
  };

  // Every review left, in one go: one message for the lot, with one Undo.
  const markAllReviewed = async (pages) => {
    setMarkingAll(true);
    const done = await inBatches(pages, (p) => complete(p.pageNumber, 'review'));
    setMarkingAll(false);
    if (done.length < pages.length) showToast(t('dashboard.failedMark'), 'error');
    if (!done.length) return;
    showToast(t('dashboard.allMarkedReviewed', { count: done.length }), 'success', {
      action: {
        label: t('dashboard.undo'),
        onClick: async () => {
          const back = await inBatches(done, (p) => undo(p.pageNumber, 'review'));
          if (back.length < done.length) showToast(t('dashboard.failedUndo'), 'error');
        },
      },
    });
  };

  const alreadyKnow = async (pageNumber, segment) => {
    const key = taskKey('new', pageNumber, segment);
    if (markingKeys.has(key) || completedKeys.has(key)) return;
    setMarkingKeys(prev => new Set(prev).add(key));
    try {
      await progressAPI.markComplete({ pageNumber, type: 'new', alreadyKnow: true });
      const taskRes = await progressAPI.getTodayTasks(isOverrideDay ? { ignoreOffDay: 'true' } : undefined);
      setData(taskRes.data.data);
      setCompletedKeys(new Set());
      setNewDoneOrder(new Map());
      showToast(t('dashboard.knownToast', { number: pageNumber }), 'success');
    } catch {
      showToast(t('dashboard.failedMark'), 'error');
    } finally {
      setMarkingKeys(prev => { const s = new Set(prev); s.delete(key); return s; });
    }
  };

  // "Check your connection" only when the request failed; a plan that came back
  // but could not be used will not load on a better connection either.
  const tasksErrorKey = loadError === 'content' ? 'dashboard.tasksLoadErrorContent' : 'dashboard.tasksLoadError';

  const stats = data?.stats;
  const missedDay = (() => {
    if (!user?.lastActiveDate) return false;
    const last = new Date(user.lastActiveDate);
    last.setUTCHours(0, 0, 0, 0);
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    return Math.round((today - last) / 86400000) > 1;
  })();

  // Behind the Review heading's hint: what the word means, then why today has as
  // many as it does (the newest pages every day, plus a share of the rest).
  const reviewCycleCount = stats?.cycleReviewTarget ?? 0;
  const reviewRecentCount = stats?.recentReviewTarget ?? 0;
  const reviewBreakdown =
    reviewCycleCount > 0 && reviewRecentCount > 0
      ? t('hints.reviewBoth', {
        cycle: t('hints.reviewCycleOnly', { count: reviewCycleCount }),
        recent: t('hints.reviewRecentOnly', { count: reviewRecentCount }),
      })
      : reviewCycleCount > 0
        ? t('hints.reviewCycleOnly', { count: reviewCycleCount })
        : reviewRecentCount > 0
          ? t('hints.reviewRecentOnly', { count: reviewRecentCount })
          : '';
  const reviewHint = reviewBreakdown
    ? `${t('hints.review')} ${t('hints.reviewToday', { breakdown: reviewBreakdown })}`
    : t('hints.review');

  const isHafiz = (stats?.totalMemorized ?? 0) >= 604;
  const isPaused = !isHafiz && (user?.pauseNewMemorization === true);

  const handleFirstCycleResume = async () => {
    try {
      await authAPI.updateProfile({ pauseNewMemorization: false, pausedFromOnboarding: false });
      updateUser({ pauseNewMemorization: false, pausedFromOnboarding: false });
      const [taskRes, juzRes] = await Promise.all([
        progressAPI.getTodayTasks(),
        progressAPI.getJuzProgress(),
      ]);
      progressAPI.checkIn();
      setData(taskRes.data.data);
      setJuzData(juzListFrom(juzRes));
      setCycleBannerDismissed(true);
    } catch {
      showToast(t('dashboard.failedMark'), 'error');
    }
  };

  const streak = stats?.currentStreak ?? user?.currentStreak ?? 0;
  const firstName = user?.name?.split(' ')[0] ?? '';

  return (
    <PageShell>
      <PageHeader title={t('dashboard.greeting', { name: firstName })} titleClassName="text-xl sm:text-[1.75rem]" className="max-sm:flex-nowrap">
        {/* On a phone the pill is the number alone; the words are still there for a
            screen reader, and the hint explains it. */}
        <div
          data-tour="streak"
          className="inline-flex items-center gap-1.5 h-9 ps-3 pe-1.5 rounded-full bg-surface border border-line text-sm font-semibold text-ink"
        >
          <FiZap className={`w-4 h-4 ${streak > 0 ? 'text-review' : 'text-muted'}`} aria-hidden="true" />
          <span className={streak > 0 ? '' : 'sm:hidden'}>{fmtNum(streak)}</span>{' '}
          <span className="max-sm:sr-only">{streak > 0 ? t('dashboard.streakDays', { count: streak }) : t('dashboard.streakStart')}</span>
          <InfoHint text={t('hints.streak')} label={t('dashboard.streak')} />
        </div>
      </PageHeader>

      {data?.firstCycleComplete && !cycleBannerDismissed && (
        <div className="mb-5 rounded-2xl bg-brand-soft border border-brand-line p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink">{t('dashboard.firstCycleTitle')}</h2>
            <p className="mt-0.5 text-sm text-ink-2">{t('dashboard.firstCycleMsg')}</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" onClick={handleFirstCycleResume}>{t('dashboard.firstCycleResume')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setCycleBannerDismissed(true)}>{t('dashboard.firstCycleDismiss')}</Button>
          </div>
        </div>
      )}
      {isHafiz && !loading && (
        <div className="mb-5 rounded-2xl bg-brand-soft border border-brand-line p-4 sm:p-5">
          <h2 className="text-base font-semibold text-ink">{t('dashboard.hafizCongrats')}</h2>
          <p className="mt-0.5 text-sm text-ink-2">{t('dashboard.hafizMessage')}</p>
        </div>
      )}
      {missedDay && (
        <p className="mb-5 rounded-2xl bg-surface border border-line px-4 py-3 text-sm text-ink-2">{t('dashboard.missedDay')}</p>
      )}

      {/* The plan first; everything else beside it on a wide screen, under it on
          a phone. */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_21rem] gap-5 items-start">
        <section aria-label={t('dashboard.planLabel')} className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 mb-3">
            {/* Toggle buttons that say which view is showing (M-12) — not ARIA
                tabs, whose arrow-key pattern these never had. */}
            <Segmented
              label={t('dashboard.viewLabel')}
              value={view}
              onChange={(v) => { setView(v); if (v === 'week') loadWeekPlan(); }}
              options={[
                { value: 'today', label: t('dashboard.today') },
                { value: 'week', label: t('dashboard.thisWeek') },
              ]}
            />
            <Button variant="ghost" size="sm" icon={FiHelpCircle} className="-mx-3" onClick={() => setHowToOpen(true)}>{t('howTo.open')}</Button>
          </div>

          {/* A crash in the day's tasks stays here (M-14): the progress, timer
              and to-do beside them keep working, and Retry loads the tasks
              again. The tasks are a function, so a throw in their JSX happens
              inside the boundary (see ErrorBoundary), and the lists are worked
              out in there too: a plan whose lists are not what they should be
              crashes this region instead of the whole app. */}
          <ErrorBoundary name="dashboard tasks" onReset={reloadTasks} fallback={({ reset }) => <RegionFallback onRetry={reset} />}>
          {() => {
            if (loading) return <PlanSkeleton />;
            if (loadError) return <ErrorNotice message={t(tasksErrorKey)} onRetry={() => loadToday(isOverrideDay)} />;

            if (view === 'week') {
              return (
                <div className={`${cardCls} px-4 sm:px-6 py-1.5`}>
                  {weekLoading ? (
                    <div className="py-4 space-y-5" aria-busy="true">
                      {[0, 1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-10 w-full" />)}
                    </div>
                  ) : weekData ? (
                    <WeekPlan today={data} todayDate={todayDateString} days={weekData} />
                  ) : (
                    <ErrorNotice className="my-3" message={t('dashboard.weekPlanError')} onRetry={loadWeekPlan} />
                  )}
                </div>
              );
            }

            if (data?.isOffDay && !isOverrideDay) {
              return (
                <EmptyState className={cardCls} icon={LuLeaf} title={t('dashboard.restDay')} text={t('dashboard.restText')}>
                  <Button variant="secondary" to="/library">{t('dashboard.openMushaf')}</Button>
                  <Button variant="ghost" onClick={() => { setIsOverrideDay(true); loadToday(true); }}>{t('dashboard.memorizeAnyway')}</Button>
                </EmptyState>
              );
            }

            const newTasks = data?.newPages ?? [];
            const recent = (data?.recentReviewPages ?? []).map((p) => ({ ...p, isRecent: true }));
            const reviews = [...recent, ...(data?.reviewPages ?? []).map((p) => ({ ...p, isRecent: false }))];
            const newLeft = newTasks.filter((p) => !completedKeys.has(taskKey('new', p.pageNumber, p.segment)));
            const reviewsLeft = reviews.filter((p) => !completedKeys.has(taskKey('review', p.pageNumber)));

            // Today's count: what was already done when the plan loaded, plus what
            // is ticked here. A half page is one task, hence the rounding up.
            const doneBefore = Math.ceil(stats?.newPagesCompletedToday ?? 0) + (stats?.reviewsCompletedToday ?? 0);
            const totalTasks = doneBefore + newTasks.length + reviews.length;
            const doneTasks = totalTasks - newLeft.length - reviewsLeft.length;
            const allDone = newLeft.length === 0 && reviewsLeft.length === 0 && (completedKeys.size > 0 || !!stats?.todayComplete);

            const cut = REVIEWS_SHOWN + reviewsTicked;
            const shownReviews = showAllReview ? reviews : reviews.slice(0, cut);
            const grouped = recent.length > 0 && reviews.length > recent.length;
            const reviewRow = (p) => (
              <TaskRow key={`review-${p.pageNumber}`} page={p} type="review" {...taskState('review', p.pageNumber)} onComplete={markComplete} onUndo={undoComplete} />
            );
            const extraNew = isHafiz ? [] : (data?.extraNewPages ?? []);
            const extraReview = data?.extraReviewPages ?? [];
            const continuation = stats?.targetNewPages === 0 ? data?.continuationPage : null;

            return (
              <div className={`${cardCls} px-4 sm:px-6 pt-4 sm:pt-5 pb-3`}>
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-base sm:text-lg font-semibold text-ink">{t('dashboard.planLabel')}</h2>
                  {totalTasks > 0 && (
                    <p role="status" className="text-sm text-ink-2 tabular-nums">{t('dashboard.doneOf', { done: doneTasks, total: totalTasks })}</p>
                  )}
                </div>
                {totalTasks > 0 && (
                  <ProgressBar className="h-1.5 mt-2.5" value={doneTasks} max={totalTasks} label={t('dashboard.planLabel')} text={t('dashboard.doneOf', { done: doneTasks, total: totalTasks })} />
                )}

                {allDone && (
                  <div className="mt-4 flex items-center gap-3 rounded-xl bg-brand-soft px-4 py-3">
                    <FiCheckCircle className="w-5 h-5 shrink-0 text-brand-ink" aria-hidden="true" />
                    <p className="text-ui text-ink">
                      <span className="font-semibold">{t('dashboard.allDone')}</span>{' '}{t('dashboard.comeBack')}
                    </p>
                  </div>
                )}

                {!isHafiz && (newTasks.length > 0 || !allDone) && (
                  <div className="mt-5">
                    <div className="flex items-center gap-1 min-h-9" data-tour="new-mem">
                      <h3 className="text-ui font-semibold text-ink">{t('dashboard.newMem')}</h3>
                      <InfoHint text={t('hints.newMem')} label={t('dashboard.newMem')} />
                    </div>
                    {isPaused ? (
                      <div className="my-1 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-subtle ps-4 pe-2 py-2">
                        <p className="inline-flex items-center gap-2 text-sm text-ink-2">
                          <FiPauseCircle className="w-4 h-4 text-muted" aria-hidden="true" />
                          {t('dashboard.pausedTitle')}
                        </p>
                        <Button variant="ghost" size="sm" className="-ms-3" to="/settings?tab=memorization">{t('dashboard.resumeMem')}</Button>
                      </div>
                    ) : newTasks.length > 0 ? (
                      <ul className="-ms-2.5">
                        {newTasks.map((p) => (
                          <TaskRow
                            key={taskKey('new', p.pageNumber, p.segment)} page={p} type="new"
                            {...taskState('new', p.pageNumber, p.segment)}
                            onComplete={markComplete} onUndo={undoComplete} onAlreadyKnow={alreadyKnow}
                          />
                        ))}
                      </ul>
                    ) : continuation ? (
                      <ContinuationNote page={continuation} />
                    ) : (
                      <p className="py-1 text-ui text-muted">{t('dashboard.noNewToday')}</p>
                    )}
                  </div>
                )}

                {reviews.length > 0 && (
                  <div className={newTasks.length > 0 || !allDone ? 'mt-4 pt-4 border-t border-line' : 'mt-5'}>
                    <div className="flex items-center justify-between gap-2 min-h-9">
                      <div className="flex items-center gap-1" data-tour="review">
                        <h3 className="text-ui font-semibold text-ink">{t('dashboard.review')}</h3>
                        <InfoHint text={reviewHint} label={t('dashboard.review')} />
                      </div>
                      {reviewsLeft.length > 2 && (
                        <Button variant="ghost" size="sm" icon={FiCheck} loading={markingAll} onClick={() => markAllReviewed(reviewsLeft)}>
                          {t('dashboard.markAll')}
                        </Button>
                      )}
                    </div>
                    {grouped ? (
                      <>
                        <p className="mt-1 text-caption text-muted">{t('dashboard.recentGroup')}</p>
                        <ul className="-ms-2.5">{shownReviews.filter((p) => p.isRecent).map(reviewRow)}</ul>
                        {shownReviews.some((p) => !p.isRecent) && (
                          <>
                            <p className="mt-2 text-caption text-muted">{t('dashboard.cycleGroup')}</p>
                            <ul className="-ms-2.5">{shownReviews.filter((p) => !p.isRecent).map(reviewRow)}</ul>
                          </>
                        )}
                      </>
                    ) : (
                      <ul className="-ms-2.5">{shownReviews.map(reviewRow)}</ul>
                    )}
                    {cut < reviews.length && (
                      <Button variant="ghost" size="sm" className="mt-1 -ms-3" aria-expanded={showAllReview} onClick={() => setShowAllReview(!showAllReview)}>
                        {showAllReview ? t('dashboard.showLess') : t('dashboard.showAll', { count: reviews.length })}
                      </Button>
                    )}
                  </div>
                )}

                {allDone && (extraNew.length > 0 || extraReview.length > 0) && (
                  <Disclosure title={t('dashboard.wantMore')} level={3} className="mt-4 pt-1 border-t border-line" bodyClassName="pb-2">
                    {extraNew.length > 0 && (
                      <>
                        <p className="mt-1 text-caption text-muted">{t('dashboard.memorizeMore')}</p>
                        <ul className="-ms-2.5">
                          {extraNew.map((p) => (
                            <TaskRow key={`extra-${taskKey('new', p.pageNumber, p.segment)}`} page={p} type="new" isExtra
                              {...taskState('new', p.pageNumber, p.segment)} onComplete={markComplete} onUndo={undoComplete} />
                          ))}
                        </ul>
                      </>
                    )}
                    {extraReview.length > 0 && (
                      <>
                        <p className="mt-2 text-caption text-muted">{t('dashboard.reviewMore')}</p>
                        <ul className="-ms-2.5">{extraReview.map(reviewRow)}</ul>
                      </>
                    )}
                  </Disclosure>
                )}
              </div>
            );
          }}
          </ErrorBoundary>
        </section>

        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-1 items-start min-w-0">
          <ProgressCard className="md:col-span-2 lg:col-span-1" loading={loading} total={stats?.totalMemorized ?? null} juzList={juzData} hard={hardInfo} />

          {/* The session timer — the SAME one as the Library sidebar's (one shared
              timer, services/timerStore.js), so a run started there is running
              here, folded or not. */}
          <ExtraCard title={t('timer.cardTitle')} summary={<TimerSummary />} storageKey="dashboardTimer" testId="dashboard-timer" name="dashboard timer">
            <TimeTool />
          </ExtraCard>

          {/* "My to-do" — the same list as the Library sidebar's to-do tab: a
              personal list, not the daily plan. It grows to a point, then scrolls
              inside its card. */}
          <ExtraCard key={`todo-${isNarrow}`} title={t('todo.cardTitle')} summary={<TodoSummary />} storageKey="dashboardTodo" defaultOpen={!isNarrow} testId="dashboard-todo" name="dashboard to-do">
            <div className="flex flex-col max-h-80"><TodoList variant="card" /></div>
          </ExtraCard>
        </div>
      </div>

      {/* A verse for the day, in the language of the page (Arabic text for AR, a
          translation for EN), or a curated line when it could not be fetched. */}
      <figure className="mt-10 mb-2 text-center max-w-xl mx-auto">
        {dailyVerse?.lang === 'ar' ? (
          <blockquote dir="rtl" className="arabic text-ink-2 text-lg leading-loose">{dailyVerse.text}</blockquote>
        ) : (
          <blockquote className="text-ui leading-relaxed text-ink-2">{(dailyVerse ?? quote).text}</blockquote>
        )}
        <figcaption className="mt-1 text-caption text-muted">{(dailyVerse ?? quote).source}</figcaption>
      </figure>

      <HowToMemorizeModal isOpen={howToOpen} onClose={() => setHowToOpen(false)} />
    </PageShell>
  );
}
