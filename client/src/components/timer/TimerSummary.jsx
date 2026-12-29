import { useTranslation } from 'react-i18next';
import { FiBell } from 'react-icons/fi';
import { LuClock, LuHourglass, LuTimer } from 'react-icons/lu';
import { liveReadout, readoutOf } from '../../utils/timerCore';
import Tooltip from '../Tooltip';
import { useReadout } from './useReadout';

const MODE_ICONS = { stopwatch: LuTimer, timer: LuHourglass, clock: LuClock };
const TONES = { running: 'text-brand-ink', done: 'text-review-ink' };

// The one-line summary: the time that matters most (utils/timerCore.js liveReadout) or, with nothing
// running, the selected mode's resting value.
//   onlyLive   nothing at all unless a time is running or a countdown has just ended (beside another
//              tool's tab)
//   plain      the time alone, for a tight corner
export function TimerSummary({ onlyLive = false, plain = false }) {
  const { t } = useTranslation();
  const { which, status, text } = useReadout((state, settings, now, isArabic) =>
    liveReadout(state, now) ?? readoutOf(state.mode, state, settings, now, isArabic));
  if (onlyLive && !TONES[status]) return null;
  const isDone = status === 'done';
  const Icon = isDone ? FiBell : MODE_ICONS[which];
  return (
    <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${plain ? 'text-xs' : 'text-caption'} ${TONES[status] ?? 'text-muted'}`}>
      {status === 'running' && !plain && <span className="w-1.5 h-1.5 rounded-full bg-current timer-live-dot" aria-hidden="true" />}
      {!plain && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
      <span dir={which === 'clock' ? undefined : 'ltr'}>{isDone ? t('timer.ended.short') : text}</span>
      {status === 'paused' && <span className="sr-only">{t('timer.pausedSr')}</span>}
    </span>
  );
}

// A running time whose tool is out of sight, for the reader's bar while its side panel is hidden: a
// press brings the timer back. Nothing at all while nothing is running (or has just ended).
export function TimerChip({ onOpen }) {
  const { t } = useTranslation();
  const readout = useReadout((state, _settings, now) => liveReadout(state, now));
  if (!readout) return null;
  const { which, status, text } = readout;
  const isDone = status === 'done';
  const Icon = isDone ? FiBell : MODE_ICONS[which];
  const label = isDone ? t('timer.indicator.done') : t(`timer.indicator.${which}`, { time: text });
  return (
    <Tooltip label={label}>
      <button
        type="button"
        onClick={onOpen}
        aria-label={label}
        data-testid="timer-chip"
        className={`shrink-0 h-9 px-2 inline-flex items-center gap-1.5 rounded-xl text-caption font-semibold tabular-nums transition-colors ${
          isDone ? 'bg-review-soft text-review-ink timer-done' : 'text-brand-ink hover:bg-brand-soft'}`}
      >
        <Icon className="w-4 h-4" aria-hidden="true" />
        <span dir="ltr">{text}</span>
      </button>
    </Tooltip>
  );
}
