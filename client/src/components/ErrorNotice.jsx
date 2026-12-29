import { useTranslation } from 'react-i18next';
import { FiAlertCircle, FiRefreshCw } from 'react-icons/fi';
import Button from './ui/Button';
import { TOUCH } from './ui/styles';

// What a part of the page shows when its data could not be loaded, or when it
// crashed (see RegionFallback) — an honest "this failed" with a Retry, in place
// of a spinner that never stops or an empty list that reads as "you have none"
// (M-14). Two sizes:
//   block  — a section's worth: the Progress/Leaderboard error banner
//   inline — one line inside a small panel (a sidebar list, a toolbar)
// `onRetry` is optional: without it the notice only says what happened.
// `onDismiss` (block only) adds Close, for a notice standing in for a panel
// that floats over the page (the tafsir sheet, the search box).
export default function ErrorNotice({ message, onRetry, onDismiss, variant = 'block', className = '' }) {
  const { t } = useTranslation();
  const text = message ?? t('common.loadFailed');

  if (variant === 'inline') {
    return (
      <div role="alert" className={`flex items-center gap-2 text-caption text-danger-ink ${className}`}>
        <FiAlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="flex-1 min-w-0">{text}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={`shrink-0 min-h-7 px-1.5 inline-flex items-center gap-1 font-semibold text-brand-ink hover:underline ${TOUCH}`}
          >
            <FiRefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {t('common.retry')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={`bg-danger-soft border border-danger-line rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <p className="flex items-start gap-2.5 text-sm font-medium text-danger-ink">
        <FiAlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </p>
      {(onRetry || onDismiss) && (
        <div className="self-start sm:self-auto shrink-0 flex items-center gap-2">
          {onRetry && <Button variant="secondary" size="sm" icon={FiRefreshCw} onClick={onRetry}>{t('common.retry')}</Button>}
          {onDismiss && <Button variant="secondary" size="sm" onClick={onDismiss}>{t('common.close')}</Button>}
        </div>
      )}
    </div>
  );
}

// What a local ErrorBoundary shows in place of one region of a page that
// crashed: that part failed, Retry draws it again, the rest carries on.
//   <ErrorBoundary name="tafsir" fallback={({ reset }) => <RegionFallback onRetry={reset} />}>
export function RegionFallback(props) {
  const { t } = useTranslation();
  return <ErrorNotice {...props} message={t('errorBoundary.region')} />;
}
