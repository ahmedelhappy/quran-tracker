import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronDown } from 'react-icons/fi';
import { useTimerSettings, useTimerState, useTimerStore, useTimerValue } from '../../hooks/useTimer';
import { timerStatus } from '../../utils/timerCore';
import Segmented from '../ui/Segmented';
import { TOUCH } from '../ui/styles';
import DurationPicker from './DurationPicker';
import Readout from './Readout';
import TimerControls from './TimerControls';
import TimerOptions from './TimerOptions';

const MODES = ['stopwatch', 'timer', 'clock'];

// The time tool: a stopwatch, a countdown and a clock over the app's ONE shared timer
// (services/timer/timerStore.js), so the reader's sidebar and the Dashboard's card are two views of the
// same run. Minimal by default: mode, readout, start / pause / reset and the countdown's presets,
// with everything else behind "Options".
//
// `showRecitationOption` offers "pause the recitation" where there is one (the reader).
export default function TimeTool({ showRecitationOption = false }) {
  const { t } = useTranslation();
  const store = useTimerStore();
  const { mode, timer } = useTimerState();
  const { advancedOpen: isAdvanced } = useTimerSettings();
  const optionsId = useId();
  // The countdown's status, read again at its end (the tick runs while it runs).
  const countdown = useTimerValue(({ timer: { run } }, _settings, now) => timerStatus(run, now), { live: timer.run?.startedAt != null });

  return (
    <div className="flex flex-col gap-3">
      <Segmented
        full
        size="sm"
        label={t('timer.modeLabel')}
        value={mode}
        onChange={(m) => store.setMode(m)}
        options={MODES.map((m) => ({ value: m, label: t(`timer.mode.${m}`) }))}
      />
      <Readout mode={mode} isDone={mode === 'timer' && countdown === 'done'} />
      {mode === 'timer' && timer.run == null && <DurationPicker />}
      {mode !== 'clock' && <div className="flex items-center gap-2"><TimerControls mode={mode} countdown={countdown} /></div>}
      <button
        type="button"
        onClick={() => store.updateSettings({ advancedOpen: !isAdvanced })}
        aria-expanded={isAdvanced}
        aria-controls={isAdvanced ? optionsId : undefined}
        className={`inline-flex items-center gap-1 self-start min-h-8 text-caption font-medium text-muted hover:text-ink transition-colors ${TOUCH}`}
      >
        {t('timer.advanced')}
        <FiChevronDown className={`w-4 h-4 transition-transform ${isAdvanced ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {isAdvanced && <TimerOptions id={optionsId} showRecitationOption={showRecitationOption} />}
    </div>
  );
}
