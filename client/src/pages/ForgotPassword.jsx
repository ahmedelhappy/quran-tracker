import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authAPI } from '../services/api';
import { usePasswordResetAvailable } from '../hooks/usePasswordResetAvailable';
import { useHeadMeta } from '../hooks/useHeadMeta';
import { apiErrorMessage } from '../utils/apiError';
import AuthCard from '../components/AuthCard';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import { inputCls, linkCls } from '../components/ui/styles';

// Asks the server to email a reset link (H-06). Every accepted request gets the
// same neutral confirmation, whether or not the address has an account — the
// server answers them identically, and the page must not tell them apart
// either. Only what the reader can fix (a malformed address, too many tries, no
// connection) is reported as an error.
const ForgotPassword = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const available = usePasswordResetAvailable();
  useHeadMeta('robots', 'noindex');
  // The sign-in form hands over what was typed there, so it need not be typed again.
  const [email, setEmail] = useState(() => (typeof location.state?.email === 'string' ? location.state.email : ''));
  const [sentTo, setSentTo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const titleRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const address = email.trim();
    try {
      await authAPI.forgotPassword(address);
      // The form is replaced by the confirmation; focus goes to its heading.
      flushSync(() => setSentTo(address));
      titleRef.current?.focus();
    } catch (err) {
      const message = apiErrorMessage(err, t, 'common.error');
      // Rendered before focus moves, so the field is already described by it.
      flushSync(() => setError(message));
      document.getElementById('email')?.focus();
    } finally {
      setLoading(false);
    }
  };

  const backToLogin = <Link to="/login" className={linkCls}>{t('auth.backToLogin')}</Link>;

  if (available === false) {
    return (
      <AuthCard title={t('auth.forgot.title')} after={backToLogin}>
        <p className="text-[15px] text-ink-2">{t('auth.forgot.unavailable')}</p>
      </AuthCard>
    );
  }

  if (sentTo !== null) {
    return (
      <AuthCard title={t('auth.forgot.sentTitle')} titleRef={titleRef} after={backToLogin}>
        {/* The address on a line of its own, left to right: inside the Arabic
            sentence the bidi algorithm and line wrapping pulled it apart
            ("ar-123@…" broke after "ar-" and showed as "-ar"). */}
        <div role="status" className="text-[15px] leading-relaxed text-ink-2">
          <p dir="ltr" className="font-medium text-ink rtl:text-right break-all mb-2">{sentTo}</p>
          <p>{t('auth.forgot.sent')}</p>
        </div>
        <Button variant="secondary" onClick={() => setSentTo(null)} className="mt-5 w-full">{t('auth.forgot.tryAgain')}</Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('auth.forgot.title')} subtitle={t('auth.forgot.subtitle')} after={backToLogin}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="email" label={t('auth.email')} error={error}>
          <input
            id="email" type="email" value={email} autoComplete="email" required
            {...(error ? { 'aria-invalid': true, 'aria-describedby': 'email-error' } : {})}
            onChange={(e) => { setEmail(e.target.value); setError(null); }}
            placeholder={t('auth.emailPlaceholder')} className={inputCls}
          />
        </Field>
        <Button type="submit" size="lg" loading={loading} className="w-full">{t('auth.forgot.submit')}</Button>
      </form>
    </AuthCard>
  );
};

export default ForgotPassword;
