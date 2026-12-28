import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiWifiOff, FiCloudOff, FiRefreshCw } from 'react-icons/fi';
import { useAuth } from '../hooks/useAuth';
import Button from './ui/Button';

// Shown in place of a page while a stored session could not be CHECKED (no
// network, a 5xx, a timeout — see checkAuth in AuthContext). The reader is
// still signed in, so this must not look like the login page: it says what
// happened, retries on demand (and by itself when the connection comes back),
// and offers signing out only as the deliberate second choice.
const SessionUnavailable = () => {
  const { t } = useTranslation();
  const { sessionError, retrySession, logout } = useAuth();
  const [retrying, setRetrying] = useState(false);
  const offline = sessionError === 'offline';
  const Icon = offline ? FiWifiOff : FiCloudOff;

  const retry = async () => {
    setRetrying(true);
    try { await retrySession(); } finally { setRetrying(false); }
  };

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
      <div role="alert" className="w-full max-w-md bg-surface rounded-2xl border border-line p-6 sm:p-8 text-center">
        <span className="mx-auto mb-4 w-12 h-12 rounded-full bg-review-soft text-review-ink inline-flex items-center justify-center">
          <Icon className="w-6 h-6" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold text-ink mb-1">
          {t(offline ? 'session.offlineTitle' : 'session.serverTitle')}
        </h1>
        <p className="text-[15px] text-ink-2 mb-6 leading-relaxed">
          {t(offline ? 'session.offlineBody' : 'session.serverBody')}
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
          <Button onClick={retry} loading={retrying} icon={FiRefreshCw}>
            {retrying ? t('session.retrying') : t('common.retry')}
          </Button>
          <Button variant="secondary" onClick={logout}>{t('session.signOut')}</Button>
        </div>
      </div>
    </div>
  );
};

// The same news on a PUBLIC page (the Library, About), which stays readable
// without an account: a slim bar instead of a screen. Without it the page just
// looked signed out — with nothing saying the session was only unchecked —
// and its account features stay hidden until the check succeeds.
export const SessionNotice = () => {
  const { t } = useTranslation();
  const { isAuthenticated, loading, sessionError, retrySession } = useAuth();
  const [retrying, setRetrying] = useState(false);
  if (loading || isAuthenticated || !sessionError) return null;
  const offline = sessionError === 'offline';
  const Icon = offline ? FiWifiOff : FiCloudOff;

  const retry = async () => {
    setRetrying(true);
    try { await retrySession(); } finally { setRetrying(false); }
  };

  return (
    <div role="status" className="bg-review-soft border-b border-review-line px-4 py-2">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-review-ink ">
        <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{t(offline ? 'session.noticeOffline' : 'session.noticeServer')}</span>
        <button
          type="button"
          onClick={retry}
          disabled={retrying}
          className="inline-flex items-center gap-1.5 min-h-8 pointer-coarse:min-h-11 font-semibold underline underline-offset-2 disabled:opacity-60"
        >
          <FiRefreshCw className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
          {retrying ? t('session.retrying') : t('common.retry')}
        </button>
      </div>
    </div>
  );
};

export default SessionUnavailable;
