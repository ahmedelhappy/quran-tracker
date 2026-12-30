import { useTranslation } from 'react-i18next';
import { FiRefreshCw } from 'react-icons/fi';
import { useAuth } from '../../hooks/useAuth';
import { useSessionRetry } from './useSessionRetry';

// The same news as SessionUnavailable's on a PUBLIC page (the Library, About), which can be read without an
// account: a slim bar instead of a screen. Without it the page just looked signed out, and what belongs to the
// account stays hidden until the check succeeds.
export default function SessionNotice() {
  const { t } = useTranslation();
  const { isAuthenticated, loading, sessionError } = useAuth();
  const { isOffline, icon, isRetrying, retry } = useSessionRetry();
  if (loading || isAuthenticated || !sessionError) return null;
  const Icon = icon;
  return (
    <div role="status" className="bg-review-soft border-b border-review-line px-4 py-2">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-review-ink">
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{t(isOffline ? 'session.noticeOffline' : 'session.noticeServer')}</span>
        <button
          type="button"
          onClick={retry}
          disabled={isRetrying}
          className="inline-flex items-center gap-1.5 min-h-8 pointer-coarse:min-h-11 font-semibold underline underline-offset-2 disabled:opacity-60"
        >
          <FiRefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} aria-hidden="true" />
          {t(isRetrying ? 'session.retrying' : 'common.retry')}
        </button>
      </div>
    </div>
  );
}
