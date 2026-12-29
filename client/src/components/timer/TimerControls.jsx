import { useTranslation } from 'react-i18next';
import { FiPause, FiPlay, FiRotateCcw, FiX } from 'react-icons/fi';
import { useTimerState, useTimerStore } from '../../hooks/useTimer';
import { stopwatchStatus } from '../../utils/timerCore';
import Button from '../ui/Button';

const START_LABELS = { running: 'timer.pause', paused: 'timer.resume', idle: 'timer.start' };

// One main button; Reset joins it once there is something to reset.
function StartStop({ status, onStart, onPause, onReset }) {
  const { t } = useTranslation();
  const isRunning = status === 'running';
  return (
    <>
      <Button size="sm" className="flex-1" icon={isRunning ? FiPause : FiPlay} onClick={isRunning ? onPause : onStart}>
        {t(START_LABELS[status])}
      </Button>
      {status !== 'idle' && (
        <Button size="sm" variant="secondary" className="flex-1" icon={FiRotateCcw} onClick={onReset}>{t('timer.reset')}</Button>
      )}
    </>
  );
}

// The buttons of the stopwatch or of the countdown (`countdown`: its status, utils/timerCore.js).
export default function TimerControls({ mode, countdown }) {
  const { t } = useTranslation();
  const store = useTimerStore();
  const { stopwatch } = useTimerState();
  if (mode === 'stopwatch') {
    return (
      <StartStop
        status={stopwatchStatus(stopwatch)}
        onStart={() => store.startStopwatch()} onPause={() => store.pauseStopwatch()} onReset={() => store.resetStopwatch()}
      />
    );
  }
  if (countdown !== 'done') {
    return (
      <StartStop
        status={countdown}
        onStart={() => store.startTimer()} onPause={() => store.pauseTimer()} onReset={() => store.resetTimer()}
      />
    );
  }
  return (
    <>
      <Button size="sm" className="flex-1" icon={FiX} onClick={() => store.resetTimer()}>{t('timer.dismiss')}</Button>
      <Button
        size="sm" variant="secondary" className="flex-1" icon={FiRotateCcw}
        onClick={() => { store.resetTimer(); store.startTimer(); }}
      >
        {t('timer.restart')}
      </Button>
    </>
  );
}
