import { useCallback, useEffect, useRef, useState } from 'react';
import { authAPI, progressAPI } from '../../services/api';
import { reportLoadFailure } from '../../utils/reportError';
import { useAuth } from '../useAuth';

// The per-Juz list. The progress card reads it above every error boundary, so a reply that is not
// a list of Juz would take the whole dashboard down: it fails the load instead.
const juzListFrom = (res) => {
  const list = res.data?.data;
  if (!Array.isArray(list) || !list.every((juz) => juz != null && typeof juz === 'object')) {
    throw new Error('Unexpected Juz progress payload');
  }
  return list;
};

const readTasks = (ignoreOffDay) => progressAPI.getTodayTasks(ignoreOffDay ? { ignoreOffDay: 'true' } : undefined);

// Shown means counted: the check-in is what keeps the streak, and it goes out once the plan is in.
const readPlan = async (ignoreOffDay) => {
  const [tasks, juz] = await Promise.all([readTasks(ignoreOffDay), progressAPI.getJuzProgress()]);
  progressAPI.checkIn(ignoreOffDay);
  return { plan: tasks.data.data, juzList: juzListFrom(juz) };
};

// Today's plan and the progress beside it. `status` is 'loading', 'ready', or how the load failed:
// 'request' or 'content' (utils/reportError.js). A failure used to fall through to "no new pages
// today", which was wrong news about the reader's day.
//
// `isRestDayWork`: "memorize anyway" was pressed on a rest day.
export function useTodayPlan() {
  const { updateUser } = useAuth();
  const [{ plan, juzList }, setLoaded] = useState({ plan: null, juzList: [] });
  const [status, setStatus] = useState('loading');
  const [isRestDayWork, setIsRestDayWork] = useState(false);

  const isGoneRef = useRef(false);
  useEffect(() => {
    isGoneRef.current = false;
    return () => { isGoneRef.current = true; };
  }, []);

  const load = useCallback((ignoreOffDay) => readPlan(ignoreOffDay).then(
    (loaded) => {
      if (isGoneRef.current) return;
      setLoaded(loaded);
      setStatus('ready');
    },
    (error) => {
      const kind = reportLoadFailure(error, "today's plan");
      if (!isGoneRef.current) setStatus(kind);
    },
  ), []);
  useEffect(() => { load(false); }, [load]);
  const reload = (ignoreOffDay = isRestDayWork) => {
    setStatus('loading');
    return load(ignoreOffDay);
  };

  const setPlan = (change) => setLoaded((loaded) => ({ ...loaded, plan: change(loaded.plan) }));
  return {
    plan, juzList, status, reload, isRestDayWork,
    workOnRestDay: () => { setIsRestDayWork(true); return reload(true); },
    // The tasks alone, after a page was taken out of the plan.
    reloadTasks: async () => {
      const res = await readTasks(isRestDayWork);
      setPlan(() => res.data.data);
    },
    // The day's first completion starts or extends the streak, and undoing the last one gives it
    // back: shown at once, not after a reload.
    setStreak: (currentStreak) => {
      if (currentStreak !== undefined) setPlan((p) => p && { ...p, stats: { ...p.stats, currentStreak } });
    },
    // After the first cycle of reviews: new pages again.
    resumeNewPages: async () => {
      const profile = { pauseNewMemorization: false, pausedFromOnboarding: false };
      await authAPI.updateProfile(profile);
      updateUser(profile);
      setLoaded(await readPlan(false));
    },
  };
}
