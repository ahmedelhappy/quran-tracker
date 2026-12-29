import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authAPI } from '../services/api';
import { useAuth } from './useAuth';
import { useToast } from './useToast';

// The plan as the Settings page edits it, read off the account. `recent: null` leaves the number of
// recent pages to the server.
const planOf = (user) => ({
  pages: user?.dailyNewPages ?? 1,
  offDays: [...(user?.offDays ?? [])].sort(),
  direction: user?.memorizationDirection ?? 'fromStart',
  startPage: user?.newMemorizationStartPage ?? null,
  pace: user?.cycleReviewCount != null ? 'fixed' : (user?.reviewIntensity ?? 'standard'),
  count: user?.cycleReviewCount ?? 5,
  recent: user?.recentReviewCount ?? null,
  cycleStart: user?.cycleReviewStartPage ?? null,
});
// The same plan gives the same text. The fixed number matters only while it is in use.
const signatureOf = (plan) =>
  JSON.stringify({ ...plan, offDays: [...plan.offDays].sort(), count: plan.pace === 'fixed' ? plan.count : 0 });

const profileOf = (plan, saved) => ({
  dailyNewPages: plan.pages,
  offDays: plan.offDays,
  recentReviewCount: plan.recent,
  memorizationDirection: plan.direction,
  newMemorizationStartPage: plan.startPage,
  // Sent only when it moved: the server restarts the cycle at a new point.
  ...(plan.cycleStart !== saved.cycleStart && { cycleReviewStartPage: plan.cycleStart }),
  ...(plan.pace === 'fixed' ? { cycleReviewCount: plan.count } : { reviewIntensity: plan.pace, cycleReviewCount: null }),
});

// The plan being edited, saved as a whole by the page's Save bar.
//   set(change)    changes some of it
//   isChanged      something is not saved yet
//   startOver()    back to the account's plan. It happens by itself when that changes under the page (a
//                  save here, or in another tab).
//   round          a new number each time it starts over: a key for the controls, so that what they had
//                  open closes too
export function usePlanForm() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const saved = planOf(user);
  const [plan, setPlan] = useState(saved);
  const [round, setRound] = useState(0);
  const [isSaving, setIsSaving] = useState(false);

  const startOver = () => {
    setPlan(saved);
    setRound(round + 1);
  };
  const [startedFrom, setStartedFrom] = useState(signatureOf(saved));
  if (startedFrom !== signatureOf(saved)) {
    setStartedFrom(signatureOf(saved));
    startOver();
  }

  const save = async () => {
    setIsSaving(true);
    try {
      await authAPI.updateProfile(profileOf(plan, saved));
      await refreshUser();
      showToast(t('settings.planUpdated'), 'success');
    } catch {
      showToast(t('settings.saveFailed'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    plan, round, isSaving, save, startOver,
    set: (change) => setPlan((current) => ({ ...current, ...change })),
    isChanged: signatureOf(plan) !== signatureOf(saved),
  };
}
