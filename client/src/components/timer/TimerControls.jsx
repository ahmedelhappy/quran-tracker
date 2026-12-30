import { useTranslation } from 'react-i18next';
import { FiPause, FiPlay, FiRotateCcw, FiX } from 'react-icons/fi';
import { useTimerState, useTimerStore } from '../../hooks/useTimer';
import { stopwatchStatus } from '../../utils/timerCore';
import Button from '../ui/Button';

const START_LABELS = { idle: 'timer.start', running: 'timer.pause', paused: 'timer.resume' };

// Start, pause or go on; and Reset, once there is something to reset.
const startStop = (status, { start, pause, reset }) => {
  const isRunning = status === 'running';
  return {
    main: { icon: isRunning ? FiPause : FiPlay, labelKey: START_LABELS[status], onPress: isRunning ? pause : start },
    second: status === 'idle' ? null : { labelKey: 'timer.reset', onPress: reset },
  };
};

const buttonsOf = ({ mode, countdown, stopwatch }, store) => {
  if (mode === 'stopwatch') {
    return startStop(stopwatchStatus(stopwatch), {
      start: () => store.startStopwatch(), pause: () => store.pauseStopwatch(), reset: () => store.resetStopwatch(),
    });
  }
  const reset = () => store.resetTimer();
  if (countdown === 'done') {
    return {
      main: { icon: FiX, labelKey: 'timer.dismiss', onPress: reset },
      second: { labelKey: 'timer.restart', onPress: () => { reset(); store.startTimer(); } },
    };
  }
  return startStop(countdown, { start: () => store.startTimer(), pause: () => store.pauseTimer(), reset });
};

// The buttons of the stopwatch or of the countdown (`countdown`: its status, utils/timerCore.js). The same two are drawn
// whatever they do at the moment, so that the one just pressed keeps the focus.
export default function TimerControls({ mode, countdown }) {
  const { t } = useTranslation();
  const { stopwatch } = useTimerState();
  const { main, second } = buttonsOf({ mode, countdown, stopwatch }, useTimerStore());
  return (
    <>
      <Button size="sm" className="flex-1" icon={main.icon} onClick={main.onPress}>{t(main.labelKey)}</Button>
      {second && (
        <Button size="sm" variant="secondary" className="flex-1" icon={FiRotateCcw} onClick={second.onPress}>{t(second.labelKey)}</Button>
      )}
    </>
  );
}
