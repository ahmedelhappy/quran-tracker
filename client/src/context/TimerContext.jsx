import { useEffect, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { TimerContext } from '../hooks/useTimer';
import { chimeUnlocked, playChime, unlockChime } from '../services/chime';
import { TimerStore } from '../services/timer/timerStore';
import { setTitlePrefix } from '../utils/documentTitle';
import { partSeparator, toArabicDigits } from '../utils/formatNumber';
import { listen } from '../utils/listen';
import { liveReadout } from '../utils/timerCore';

// What the end of a phase says, aloud and in a notification.
const messageKeyOf = ({ done, kind }) => {
  if (done) return 'timer.ended.done';
  return kind === 'focus' ? 'timer.ended.focus' : 'timer.ended.break';
};

const canNotify = () => typeof Notification !== 'undefined' && Notification.permission === 'granted';

const notify = (title, body) => {
  try {
    const notification = new Notification(title, { body, tag: 'quran-timer', icon: '/icon-192.png' });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch { /* some mobile browsers notify only from a service worker */ }
};

// Every tab tells its own screen reader of the end of a phase (the message this answers). The ONE tab that won the claim
// plays the chime, and notifies when the reader is elsewhere.
function useAnnouncements(store) {
  const { t } = useTranslation();
  const [message, setMessage] = useState('');
  useEffect(() => store.onEvent((event) => {
    const { type, done, settings } = event;
    const text = t(messageKeyOf(event));
    if (type === 'phaseEnd') {
      // Emptied first, so that the same words twice in a row are read out twice.
      setMessage('');
      requestAnimationFrame(() => setMessage(text));
      return;
    }
    if (settings.chime) playChime({ kind: done ? 'end' : 'phase', volume: settings.volume });
    if (settings.notify && document.visibilityState === 'hidden' && canNotify()) notify(t('timer.notifyTitle'), text);
  }), [store, t]);
  return message;
}

// After a reload the countdown goes on, but the sound is locked again (the browser's autoplay policy). The reader's next
// press of anything unlocks it, so that the end can still chime.
function useChimeAfterReload(store) {
  const hasRun = useSyncExternalStore(store.subscribe, () => store.getState().timer.run != null);
  useEffect(() => {
    if (!hasRun || chimeUnlocked()) return undefined;
    const unlock = () => {
      unlockChime();
      stopListening();
    };
    const stopListening = listen(window, { pointerdown: unlock, keydown: unlock }, true);
    return stopListening;
  }, [hasRun]);
}

// The running time in front of the tab's title, for whoever asked for it. The title behind it is the page's own
// (utils/documentTitle.js keeps the two apart).
function useTimeInTitle(store) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const isWanted = useSyncExternalStore(store.subscribe, () => store.getSettings().titleTime);
  const time = useSyncExternalStore(isWanted ? store.subscribeLive : store.subscribe, () => {
    const live = isWanted && liveReadout(store.getState(), store.getNow());
    if (!live) return '';
    if (live.status === 'done') return `⏰ ${t('timer.ended.short')}`;
    return `${live.which === 'timer' ? '⏳' : '⏱'} ${isArabic ? toArabicDigits(live.text) : live.text}`;
  });
  useEffect(() => { setTitlePrefix(time ? `${time}${partSeparator(isArabic)}` : ''); }, [time, isArabic]);
  useEffect(() => () => setTitlePrefix(''), []);
}

// The app's one timer (services/timer/timerStore.js). It is above the router, so it outlives every change of page: the
// Library and the Dashboard show the same run.
export function TimerProvider({ children }) {
  const [store] = useState(() => new TimerStore());
  useEffect(() => store.attach(), [store]);
  useChimeAfterReload(store);
  useTimeInTitle(store);
  const message = useAnnouncements(store);
  return (
    <TimerContext value={store}>
      {children}
      <div className="sr-only" role="status" aria-live="assertive" aria-atomic="true">{message}</div>
    </TimerContext>
  );
}
