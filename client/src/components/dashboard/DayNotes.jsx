import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiZap } from 'react-icons/fi';
import { useDailyVerse } from '../../hooks/dashboard/useDailyVerse';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useToast } from '../../hooks/useToast';
import { daysSince } from '../../utils/dates';
import InfoHint from '../InfoHint';
import Button from '../ui/Button';

// What the dashboard says around the plan: the streak, the news of the day, and a verse under it.

// On a phone the pill is the number alone; the words are still there for a screen reader, and the
// hint explains it.
export function StreakPill({ days }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const on = days > 0;
  return (
    <div
      data-tour="streak"
      className="inline-flex items-center gap-1.5 h-9 ps-3 pe-1.5 rounded-full bg-surface border border-line text-sm font-semibold text-ink"
    >
      <FiZap className={`w-4 h-4 ${on ? 'text-review' : 'text-muted'}`} aria-hidden="true" />
      <span className={on ? '' : 'sm:hidden'}>{fmtNum(days)}</span>{' '}
      <span className="max-sm:sr-only">{on ? t('dashboard.streakDays', { count: days }) : t('dashboard.streakStart')}</span>
      <InfoHint text={t('hints.streak')} label={t('dashboard.streak')} />
    </div>
  );
}

// Every page memorized before was reviewed once: the way back to new pages.
function FirstCycleNote({ onResume }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  const resume = async () => {
    try {
      await onResume();
      setDismissed(true);
    } catch {
      showToast(t('dashboard.failedMark'), 'error');
    }
  };
  return (
    <div className="mb-5 rounded-2xl bg-brand-soft border border-brand-line p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold text-ink">{t('dashboard.firstCycleTitle')}</h2>
        <p className="mt-0.5 text-sm text-ink-2">{t('dashboard.firstCycleMsg')}</p>
      </div>
      <div className="flex gap-2 shrink-0">
        <Button size="sm" onClick={resume}>{t('dashboard.firstCycleResume')}</Button>
        <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>{t('dashboard.firstCycleDismiss')}</Button>
      </div>
    </div>
  );
}

export function DayNews({ firstCycleComplete, isHafiz, lastActiveDate, onResume }) {
  const { t } = useTranslation();
  return (
    <>
      {firstCycleComplete && <FirstCycleNote onResume={onResume} />}
      {isHafiz && (
        <div className="mb-5 rounded-2xl bg-brand-soft border border-brand-line p-4 sm:p-5">
          <h2 className="text-base font-semibold text-ink">{t('dashboard.hafizCongrats')}</h2>
          <p className="mt-0.5 text-sm text-ink-2">{t('dashboard.hafizMessage')}</p>
        </div>
      )}
      {lastActiveDate && daysSince(lastActiveDate) > 1 && (
        <p className="mb-5 rounded-2xl bg-surface border border-line px-4 py-3 text-sm text-ink-2">{t('dashboard.missedDay')}</p>
      )}
    </>
  );
}

export function DailyVerse() {
  const { lang, text, source } = useDailyVerse();
  return (
    <figure className="mt-10 mb-2 text-center max-w-xl mx-auto">
      {lang === 'ar'
        ? <blockquote dir="rtl" className="arabic text-ink-2 text-lg leading-loose">{text}</blockquote>
        : <blockquote className="text-ui leading-relaxed text-ink-2">{text}</blockquote>}
      <figcaption className="mt-1 text-caption text-muted">{source}</figcaption>
    </figure>
  );
}
