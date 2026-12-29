import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiVolume2 } from 'react-icons/fi';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useTimerSettings, useTimerState, useTimerStore } from '../../hooks/useTimer';
import { playChime, unlockChime } from '../../services/chime';
import { formatDuration } from '../../utils/timerCore';
import { TOUCH } from '../ui/styles';
import NumberField from './NumberField';

function Section({ title, children }) {
  return (
    <div className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
      <span className="text-caption font-semibold text-muted">{title}</span>
      {children}
    </div>
  );
}

function Check({ checked, onChange, label, disabled = false, note }) {
  return (
    <label className={`flex items-start gap-2.5 py-1 pointer-coarse:py-2.5 text-sm leading-snug ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4.5 h-4.5 shrink-0 accent-brand"
      />
      <span className="text-ink">
        {label}
        {note && <span className="block text-caption text-muted mt-0.5">{note}</span>}
      </span>
    </label>
  );
}

// A setting that is just on or off, by its name in the settings and in the translations.
function SettingCheck({ name }) {
  const { t } = useTranslation();
  const store = useTimerStore();
  const settings = useTimerSettings();
  return <Check checked={settings[name]} onChange={(on) => store.updateSettings({ [name]: on })} label={t(`timer.adv.${name}`)} />;
}

function SoundVolume() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const store = useTimerStore();
  const { chime, volume } = useTimerSettings();
  const percent = Math.round(volume * 100);
  return (
    <div className="flex items-center gap-2">
      <FiVolume2 className="w-4 h-4 shrink-0 text-muted" aria-hidden="true" />
      <input
        type="range"
        min="0"
        max="100"
        step="5"
        value={percent}
        disabled={!chime}
        onChange={(e) => store.updateSettings({ volume: Number(e.target.value) / 100 })}
        aria-label={t('timer.adv.volume')}
        aria-valuetext={`${fmtNum(percent)}%`}
        className="flex-1 min-w-0 h-6 pointer-coarse:h-11 accent-brand disabled:opacity-40"
      />
      <button
        type="button"
        disabled={!chime}
        onClick={() => { unlockChime(); playChime({ kind: 'end', volume }); }}
        className={`shrink-0 min-h-8 px-1 text-sm font-semibold text-brand-ink hover:underline underline-offset-2 disabled:opacity-50 disabled:no-underline ${TOUCH}`}
      >
        {t('timer.adv.test')}
      </button>
    </div>
  );
}

// Focus periods with breaks between them. A countdown already going keeps the plan it started with.
function Intervals() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const store = useTimerStore();
  const { intervals } = useTimerSettings();
  const { timer } = useTimerState();
  const isLocked = timer.run != null;
  const set = (change) => store.updateSettings({ intervals: change });
  const field = (name, max) => (
    <label className="inline-flex items-center gap-1.5">
      {t(`timer.adv.${name}`)}
      <NumberField
        aria-label={t(`timer.adv.${name}`)} value={intervals[name]} min={1} max={max} disabled={isLocked}
        onChange={(n) => set({ [name]: n })}
      />
    </label>
  );
  return (
    <>
      <Check
        checked={intervals.enabled}
        disabled={isLocked}
        onChange={(enabled) => set({ enabled })}
        label={t('timer.adv.intervalsOn')}
        note={isLocked && t('timer.adv.nextRun')}
      />
      {intervals.enabled && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-2">
          {field('breakMin', 120)}
          {field('rounds', 20)}
          <p className="w-full text-caption text-muted">
            {t('timer.adv.intervalsSummary', {
              focus: fmtNum(formatDuration(timer.duration)),
              brk: fmtNum(intervals.breakMin),
              n: fmtNum(intervals.rounds),
            })}
          </p>
        </div>
      )}
    </>
  );
}

const mayNotify = async () => {
  if (Notification.permission !== 'default') return Notification.permission === 'granted';
  try {
    return await Notification.requestPermission() === 'granted';
  } catch {
    return false;
  }
};

// Permission is asked for HERE, when the reader turns the option on, never on page load. A refusal
// leaves the option off and says why.
function NotifyCheck() {
  const { t } = useTranslation();
  const store = useTimerStore();
  const { notify } = useTimerSettings();
  const [isBlocked, setIsBlocked] = useState(false);
  const isSupported = typeof Notification !== 'undefined';
  const toggle = async (on) => {
    const isAllowed = on && await mayNotify();
    store.updateSettings({ notify: isAllowed });
    setIsBlocked(on && !isAllowed);
  };
  return (
    <Check
      checked={notify && isSupported}
      disabled={!isSupported}
      onChange={toggle}
      label={t('timer.adv.notify')}
      note={isSupported ? isBlocked && t('timer.adv.notifyBlocked') : t('timer.adv.notifyUnsupported')}
    />
  );
}

// Everything past start and stop, behind "Options".
export default function TimerOptions({ id, showRecitationOption }) {
  const { t } = useTranslation();
  return (
    <div id={id} className="flex flex-col divide-y divide-line border-t border-line pt-3">
      <Section title={t('timer.adv.sound')}>
        <SettingCheck name="chime" />
        <SoundVolume />
      </Section>
      <Section title={t('timer.adv.intervals')}>
        <Intervals />
      </Section>
      <Section title={t('timer.adv.whenItEnds')}>
        <NotifyCheck />
        {showRecitationOption && <SettingCheck name="pauseRecitation" />}
      </Section>
      <Section title={t('timer.adv.display')}>
        <SettingCheck name="clock24" />
        <SettingCheck name="clockSeconds" />
        <SettingCheck name="titleTime" />
      </Section>
    </div>
  );
}
