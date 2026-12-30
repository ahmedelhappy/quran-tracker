import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheckCircle, FiAlertCircle, FiInfo, FiX } from 'react-icons/fi';
import Button from '../components/ui/Button';
import IconButton from '../components/ui/IconButton';
import { ToastContext } from '../hooks/useToast';

// One calm card for every message; the icon and its colour say which kind.
const STYLES = {
  success: { icon: FiCheckCircle, tint: 'text-brand-ink', border: 'border-line' },
  error:   { icon: FiAlertCircle, tint: 'text-danger-ink', border: 'border-danger-line' },
  info:    { icon: FiInfo, tint: 'text-info', border: 'border-line' },
};

const DURATION = 4000;
// A toast with an action (e.g. "Restore") stays longer, so there's time to reach it.
const ACTION_DURATION = 10000;

const ToastItem = ({ id, message, type, action, duration, onDismiss }) => {
  const { t } = useTranslation();
  const s = STYLES[type] || STYLES.info;
  const Icon = s.icon;
  // The timer pauses while the toast is hovered or holds focus, so an action
  // button never vanishes from under the pointer or the keyboard.
  const remaining = useRef(duration);
  const startedAt = useRef(0);
  const timer = useRef(null);
  const start = useCallback(() => {
    clearTimeout(timer.current);
    startedAt.current = Date.now();
    timer.current = setTimeout(() => onDismiss(id), remaining.current);
  }, [id, onDismiss]);
  const pause = () => {
    clearTimeout(timer.current);
    remaining.current = Math.max(1000, remaining.current - (Date.now() - startedAt.current));
  };
  useEffect(() => { start(); return () => clearTimeout(timer.current); }, [start]);

  return (
    <div
      onMouseEnter={pause}
      onMouseLeave={start}
      onFocus={pause}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) start(); }}
      className={`pointer-events-auto bg-surface text-ink border ${s.border} ps-4 pe-1.5 py-1.5 rounded-2xl shadow-float flex items-center gap-2 min-w-[260px] max-w-md`}
    >
      <Icon className={`w-5 h-5 shrink-0 ${s.tint}`} aria-hidden="true" />
      <span className="flex-1 py-1.5 text-sm font-medium leading-snug">{message}</span>
      {action && (
        <Button variant="ghost" size="sm" onClick={() => { onDismiss(id); action.onClick(); }}>
          {action.label}
        </Button>
      )}
      <IconButton icon={FiX} label={t('common.close')} tooltip={null} size="sm" iconClassName="w-4 h-4" onClick={() => onDismiss(id)} />
    </div>
  );
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  // showToast(message, type, { action: { label, onClick }, duration })
  const showToast = useCallback((message, type = 'info', { action, duration } = {}) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type, action, duration: duration ?? (action ? ACTION_DURATION : DURATION) }]);
  }, []);

  const dismiss = useCallback((id) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);
  // One value for the provider's life. A fresh object per render re-rendered every
  // component that calls useToast — the whole Library, twice per toast (shown,
  // then gone) — although showToast itself never changes (M-10).
  const value = useMemo(() => ({ showToast }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* data-dialog-keep: a modal's inert sweep (useDialog) skips this region,
          so a toast raised while a dialog is up is still announced and clickable.

          Top centre, just under the navbar — never at the bottom, where every
          action that raises a toast lives: the onboarding "Start my journey"
          button (a 4-line error toast at the bottom end covered it at
          1280×720), the Settings save bar, the progress editor's footer, the
          Library audio bar and the chat panel. Centred, so it is the same in
          either direction, and full-width-with-margins on a phone (M-12,
          WCAG 2.4.11 Focus Not Obscured). */}
      <div data-dialog-keep className="fixed top-[4.25rem] md:top-20 inset-x-0 px-4 z-[100] flex flex-col items-center pointer-events-none">
        {/* Two live regions in the one stack, both always present (a region
            that appears with its first message is often not announced): a
            failure interrupts (role="alert", assertive) so it is never lost
            behind other speech, and everything else waits its turn (M-12).
            Spacing is padding on each toast, not a gap, so an empty region
            takes no room. */}
        {[['alert', toasts.filter((t) => t.type === 'error')], ['status', toasts.filter((t) => t.type !== 'error')]].map(([role, list]) => (
          <div key={role} role={role} aria-live={role === 'alert' ? 'assertive' : 'polite'} className="flex flex-col items-center">
            {list.map((t) => (
              <div key={t.id} className="pb-2">
                <ToastItem {...t} onDismiss={dismiss} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
