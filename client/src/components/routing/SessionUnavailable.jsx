import { useTranslation } from 'react-i18next';
import { FiRefreshCw } from 'react-icons/fi';
import { useAuth } from '../../hooks/useAuth';
import Button from '../ui/Button';
import { useSessionRetry } from './useSessionRetry';

// In place of a page while the session could not be checked. The reader is still signed in, so this must not
// look like the login page: it says what happened, retries on demand (and by itself when the connection comes
// back), and offers signing out only as the deliberate second choice.
export default function SessionUnavailable() {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const { isOffline, icon, isRetrying, retry } = useSessionRetry();
  const Icon = icon;
  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center px-4">
      <div role="alert" className="w-full max-w-md bg-surface rounded-2xl border border-line p-6 sm:p-8 text-center">
        <span className="mx-auto mb-4 w-12 h-12 rounded-full bg-review-soft text-review-ink inline-flex items-center justify-center">
          <Icon className="w-6 h-6" aria-hidden="true" />
        </span>
        <h1 className="text-xl font-semibold text-ink mb-1">{t(isOffline ? 'session.offlineTitle' : 'session.serverTitle')}</h1>
        <p className="text-ui text-ink-2 mb-6 leading-relaxed">{t(isOffline ? 'session.offlineBody' : 'session.serverBody')}</p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
          <Button onClick={retry} loading={isRetrying} icon={FiRefreshCw}>{t(isRetrying ? 'session.retrying' : 'common.retry')}</Button>
          <Button variant="secondary" onClick={logout}>{t('session.signOut')}</Button>
        </div>
      </div>
    </div>
  );
}
