import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authAPI } from '../../services/api';
import Disclosure from '../ui/Disclosure';
import { cardCls } from '../ui/styles';
import Switch from '../ui/Switch';
import WholeNumber from '../ui/WholeNumber';
import CycleStart from './CycleStart';

const RECENT_MAX = 20;
// How many of the newest pages come back every day when the reader has not said: the server's own rule
// (services/dayPlan.js), shown as the number in effect.
const autoRecent = (pagesPerDay) => Math.max(3, Math.min(Math.ceil((pagesPerDay || 1) * 3), 6));

// A switch takes effect at once, so it is not part of the Save bar.
function PauseSwitch({ isPaused }) {
  const { t } = useTranslation();
  const { updateUser } = useAuth();
  const { showToast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const toggle = async (next) => {
    setIsSaving(true);
    try {
      await authAPI.updateProfile({ pauseNewMemorization: next });
      updateUser({ pauseNewMemorization: next });
      showToast(t(next ? 'settings.pauseMemToastOn' : 'settings.pauseMemToastOff'), 'success');
    } catch {
      showToast(t('settings.saveFailed'), 'error');
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <Switch
      checked={isPaused}
      onChange={toggle}
      disabled={isSaving}
      label={t('settings.pauseMemTitle')}
      description={t('settings.pauseMemDesc')}
    />
  );
}

// What few people change, folded away: a pause on new pages, how many recent pages come back every day,
// and where the review cycle starts (`plan`, `set`: hooks/usePlanForm.js).
export default function AdvancedPlan({ plan, set, memorizedPages }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const id = useId();
  const [isOpen, setIsOpen] = useState(false);
  const isPaused = user?.pauseNewMemorization === true;
  return (
    <Disclosure
      title={t('settings.advanced')}
      // New pages paused is the one thing in here that changes the whole plan, so the folded row says it.
      summary={isPaused && !isOpen ? t('settings.pauseMemTitle') : null}
      open={isOpen}
      onOpenChange={setIsOpen}
      className={cardCls}
      buttonClassName="px-4 sm:px-6 min-h-14 rounded-2xl"
      bodyClassName="px-4 sm:px-6 pb-5 space-y-6"
    >
      <PauseSwitch isPaused={isPaused} />
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <label htmlFor={`${id}-recent`} className="text-ui font-medium text-ink">{t('settings.recentReviewLabel')}</label>
          <p id={`${id}-recent-hint`} className="text-sm text-muted">{t('settings.recentReviewHint')}</p>
        </div>
        <WholeNumber
          id={`${id}-recent`} aria-describedby={`${id}-recent-hint`} className="w-20! shrink-0"
          value={plan.recent ?? autoRecent(plan.pages)} min={0} max={RECENT_MAX} onChange={(recent) => set({ recent })}
        />
      </div>
      <div>
        <label htmlFor={`${id}-cycle`} className="text-ui font-medium text-ink">{t('settings.cycleStartTitle')}</label>
        <p id={`${id}-cycle-hint`} className="mb-2 text-sm text-muted">{t('settings.cycleStartDesc')}</p>
        <CycleStart
          id={`${id}-cycle`}
          page={plan.cycleStart}
          memorizedPages={memorizedPages}
          onChange={(cycleStart) => set({ cycleStart })}
        />
      </div>
    </Disclosure>
  );
}
