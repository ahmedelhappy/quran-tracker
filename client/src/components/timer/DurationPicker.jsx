import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useTimerState, useTimerStore } from '../../hooks/useTimer';
import { MAX_DURATION_MS } from '../../utils/timerCore';
import NumberField from './NumberField';

const MINUTE = 60000;
const PRESET_MINUTES = [5, 10, 15, 25];

function Chip({ isOn, ...rest }) {
  return (
    <button
      type="button"
      className={`min-h-8 px-2 pointer-coarse:min-h-11 rounded-lg text-caption font-semibold tabular-nums border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
        isOn ? 'bg-brand-soft border-brand-line text-brand-ink' : 'border-line text-ink-2 hover:bg-subtle'}`}
      {...rest}
    />
  );
}

function CustomDuration() {
  const { t } = useTranslation();
  const store = useTimerStore();
  const { timer: { duration } } = useTimerState();
  // Typing "0" minutes on the way to "0:10" passes through 0:00, which is no duration at all. That
  // half-typed pair is held here, not committed, until it becomes a real duration; a change of
  // duration from anywhere else (a preset, another tab) drops it.
  const [pending, setPending] = useState(null);
  const [pendingFor, setPendingFor] = useState(duration);
  if (pendingFor !== duration) {
    setPendingFor(duration);
    setPending(null);
  }
  const { minutes, seconds } = pending ?? {
    minutes: Math.floor(duration / MINUTE),
    seconds: Math.floor((duration % MINUTE) / 1000),
  };
  const commit = (changed) => {
    const next = { minutes, seconds, ...changed };
    const ms = next.minutes * MINUTE + next.seconds * 1000;
    setPending(ms > 0 ? null : next);
    if (ms > 0) store.setDuration(ms);
  };
  return (
    <div className="flex items-center justify-center gap-2 text-sm text-muted">
      <span className="inline-flex items-center gap-1" dir="ltr">
        <NumberField
          aria-label={t('timer.customMinutes')} value={minutes} min={0} max={MAX_DURATION_MS / MINUTE - 1}
          onChange={(m) => commit({ minutes: m })}
        />
        <span aria-hidden="true">:</span>
        <NumberField
          aria-label={t('timer.customSeconds')} value={String(seconds).padStart(2, '0')} min={0} max={59}
          onChange={(s) => commit({ seconds: s })}
        />
      </span>
    </div>
  );
}

// How long a countdown lasts: one of the presets, or minutes and seconds typed in.
export default function DurationPicker() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const store = useTimerStore();
  const { timer: { duration } } = useTimerState();
  // The two fields show when asked for, and whenever the duration is not one of the presets (there
  // would be nothing on screen to say what it is).
  const [isCustomOpen, setIsCustomOpen] = useState(false);
  const isCustom = isCustomOpen || !PRESET_MINUTES.includes(duration / MINUTE);
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_auto] gap-1.5" role="group" aria-label={t('timer.presets')}>
        {PRESET_MINUTES.map((minutes) => {
          const isOn = !isCustom && duration === minutes * MINUTE;
          return (
            <Chip
              key={minutes}
              isOn={isOn}
              aria-pressed={isOn}
              aria-label={t('timer.presetLabel', { count: minutes, n: fmtNum(minutes) })}
              onClick={() => { setIsCustomOpen(false); store.setDuration(minutes * MINUTE); }}
            >
              {fmtNum(minutes)}
            </Chip>
          );
        })}
        <Chip isOn={isCustom} aria-expanded={isCustom} onClick={() => setIsCustomOpen(!isCustom)}>{t('timer.custom')}</Chip>
      </div>
      {isCustom && <CustomDuration />}
    </div>
  );
}
