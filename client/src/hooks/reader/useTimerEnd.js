import { useTranslation } from 'react-i18next';
import { useTimerEvent } from '../useTimer';
import { useToast } from '../useToast';

const isTypingTodo = () => !!document.activeElement?.closest('[data-testid="todo"]');

// What the reader does when the timer (TimeTool, in the panel) comes to an end. A countdown that is
// over unfolds it, so that its end is what is seen there, unless the list beside it is being typed
// in. And with that option on, the end of a focus period pauses the recitation, as its own button
// does. Every open tab hears the end, so whichever is reciting stops. Off by default: the chime
// alone never touches the recitation.
export function useTimerEnd({ onOver, recitation }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  useTimerEvent(({ type, kind, done, settings }) => {
    if (type !== 'phaseEnd') return;
    if (done && !isTypingTodo()) onOver();
    if (kind !== 'focus' || !settings.pauseRecitation || !recitation.isPlaying) return;
    recitation.pause();
    showToast(t('timer.recitationPaused'), 'info');
  });
}
