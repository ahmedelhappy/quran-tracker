import { useTranslation } from 'react-i18next';
import { FiBell } from 'react-icons/fi';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useTimerState, useTimerValue } from '../../hooks/useTimer';
import { elapsedOf, phaseAt, readoutOf } from '../../utils/timerCore';
import { useReadout } from './useReadout';

function Time({ mode, isDone }) {
  const { text } = useReadout((...now) => readoutOf(mode, ...now));
  return (
    // role=timer is a live region that is OFF by default: a screen reader can read it on demand
    // without being told every second. The end is announced separately (TimerProvider). Durations are
    // digits and colons only, pinned LTR; the clock keeps its locale's own order (Arabic puts ص / م
    // after it).
    <div
      role="timer"
      aria-atomic="true"
      dir={mode === 'clock' ? undefined : 'ltr'}
      className={`text-[2.5rem] font-semibold tabular-nums leading-none tracking-tight ${isDone ? 'text-review-ink timer-done' : 'text-ink'}`}
    >
      {text}
    </div>
  );
}

// "Focus 2 of 4" / "Break 1 of 3" under an interval countdown.
function PhaseLabel() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const state = useTimerState();
  const line = useTimerValue(({ timer: { run } }, _settings, now) => {
    if (!run || run.plan.length < 2) return '';
    const { done, phase: { kind, round, rounds } } = phaseAt(run.plan, elapsedOf(run, now));
    // There is one break fewer than there are focus periods.
    return done ? '' : `${kind}|${round}|${kind === 'break' ? rounds - 1 : rounds}`;
  }, { live: state.timer.run?.startedAt != null });
  if (!line) return null;
  const [kind, n, total] = line.split('|');
  return (
    <p className="text-caption text-muted">
      {t(`timer.phase.${kind}`, { n: fmtNum(n), total: fmtNum(total) })}
    </p>
  );
}

// The time, large, and under it the period an interval countdown is in, or that a countdown is over.
export default function Readout({ mode, isDone }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-1.5 py-2">
      <Time mode={mode} isDone={isDone} />
      {mode === 'timer' && !isDone && <PhaseLabel />}
      {isDone && (
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-review-ink">
          <FiBell className="w-4 h-4" aria-hidden="true" /> {t('timer.ended.done')}
        </p>
      )}
    </div>
  );
}
