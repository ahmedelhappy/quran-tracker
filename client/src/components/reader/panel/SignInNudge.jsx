import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { loginPathFor } from '../../../utils/returnTo';
import Button from '../../ui/Button';

// Signed out: one nudge in place of everything that belongs to an account. Not for a reader whose session only
// could not be checked: they ARE signed in, and the bar above the page says so.
export default function SignInNudge() {
  const { t } = useTranslation();
  const location = useLocation();
  const { user, loading, sessionError } = useAuth();
  if (user || loading || sessionError) return null;
  return (
    <div className="rounded-xl bg-subtle p-4">
      <p className="text-ui font-semibold text-ink">{t('library.signedOut.title')}</p>
      <p className="mt-1 text-sm text-ink-2">{t('library.signedOut.body')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" to={loginPathFor(location)}>{t('library.signedOut.signIn')}</Button>
        <Button size="sm" variant="ghost" to="/register">{t('library.signedOut.register')}</Button>
      </div>
    </div>
  );
}
