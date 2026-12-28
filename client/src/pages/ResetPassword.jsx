import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { authAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useHeadMeta } from '../hooks/useHeadMeta';
import { apiErrorMessage } from '../utils/apiError';
import { reportError } from '../utils/reportError';
import { newPasswordProblem } from '../utils/passwordRules';
import AuthCard from '../components/AuthCard';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import FormError from '../components/ui/FormError';
import PasswordInput from '../components/ui/PasswordInput';
import PasswordRule from '../components/ui/PasswordRule';
import { linkCls } from '../components/ui/styles';

// The emailed link is /reset-password#token=… (H-06). The token is in the
// fragment, which the browser sends to no server — not the static host, not
// the API, not any Referer. It is read once, here, and then wiped from the
// address bar and from this history entry, so it does not linger in history,
// a bookmark, or a screenshot of the URL.
//
// The token has the server's exact shape (RESET_TOKEN_PATTERN in
// server/utils/passwordReset.js): 43 base64url characters, ending the
// parameter. A link cut short by a mail client is then "invalid" at once,
// instead of after the reader has typed a new password twice.
const TOKEN_IN_HASH = /(?:^#|&)token=([A-Za-z0-9_-]{43})(?:&|$)/;
const readResetToken = (hash) => hash.match(TOKEN_IN_HASH)?.[1] ?? null;

const ResetPassword = () => {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuth();
  useHeadMeta('robots', 'noindex');
  useHeadMeta('referrer', 'no-referrer');

  const [token] = useState(() => readResetToken(window.location.hash));
  useEffect(() => {
    if (!window.location.hash) return;
    // A browser may refuse (Safari throttles replaceState, a sandboxed frame
    // forbids it). The token is already read, so the page works on; the throw
    // must not reach an error boundary and take the form away with it. The
    // report carries no URL: the one still in the address bar has the token.
    try {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    } catch (err) {
      reportError(err, { source: 'reset-password: clearing the token from the URL' });
    }
  }, []);

  // No token, or the server refused it: the link is dead, and the only way on
  // is a new one. The server's one code covers unknown, used and expired alike.
  const [linkDead, setLinkDead] = useState(!token);
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const titleRef = useRef(null);

  // The same inline-error pattern as Register (M-12): said under the field it is
  // about, or above the button, tied to it, rendered before focus moves there.
  const [error, setError] = useState(null); // { field: 'password' | 'confirmPassword' | 'form', message } | null
  const set = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError(null); };
  const fail = (field, message) => {
    flushSync(() => setError({ field, message }));
    if (field !== 'form') document.getElementById(field)?.focus();
  };
  const messageFor = (field) => (error?.field === field ? error.message : null);
  const props = (field, helpId) => {
    if (messageFor(field)) return { 'aria-invalid': true, 'aria-describedby': `${field}-error` };
    if (error?.field === 'form') return { 'aria-invalid': true, 'aria-describedby': 'reset-error' };
    return helpId ? { 'aria-describedby': helpId } : {};
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const problem = newPasswordProblem(form.password);
    if (problem) { fail('password', t(problem === 'tooShort' ? 'auth.passwordTooShort' : 'auth.passwordTooLong')); return; }
    if (form.password !== form.confirm) { fail('confirmPassword', t('auth.passwordsMismatch')); return; }
    setLoading(true);
    try {
      await authAPI.resetPassword(token, form.password);
      // The reset ended every session, this device's included: let it go here
      // too, rather than leave a dead token to bounce the next request.
      if (isAuthenticated) logout();
      showToast(t('auth.reset.done'), 'success');
      navigate('/login', { replace: true });
    } catch (err) {
      setLoading(false);
      const code = err?.response?.data?.code;
      if (code === 'RESET_TOKEN_INVALID') {
        flushSync(() => setLinkDead(true));
        titleRef.current?.focus();
      } else if (code === 'PASSWORD_TOO_SHORT') fail('password', t('auth.passwordTooShort'));
      else if (code === 'PASSWORD_TOO_LONG') fail('password', t('auth.passwordTooLong'));
      else fail('form', apiErrorMessage(err, t, 'common.error'));
    }
  };

  const backToLogin = <Link to="/login" className={linkCls}>{t('auth.backToLogin')}</Link>;

  if (linkDead) {
    return (
      <AuthCard title={t('auth.reset.invalidTitle')} titleRef={titleRef} after={backToLogin}>
        <p className="text-[15px] leading-relaxed text-ink-2">{t('auth.reset.invalid')}</p>
        <Button size="lg" to="/forgot-password" className="mt-5 w-full">{t('auth.reset.requestNew')}</Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('auth.reset.title')} subtitle={t('auth.reset.subtitle')} titleRef={titleRef} after={backToLogin}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="password" label={t('auth.reset.newPassword')} error={messageFor('password')} help={<PasswordRule id="password-help" value={form.password} />}>
          <PasswordInput id="password" autoComplete="new-password" required {...props('password', 'password-help')} value={form.password} onChange={set('password')} />
        </Field>
        <Field id="confirmPassword" label={t('auth.confirmPassword')} error={messageFor('confirmPassword')}>
          <PasswordInput id="confirmPassword" autoComplete="new-password" required {...props('confirmPassword')} value={form.confirm} onChange={set('confirm')} />
        </Field>
        <FormError id="reset-error">{messageFor('form')}</FormError>
        <Button type="submit" size="lg" loading={loading} className="w-full">{t('auth.reset.submit')}</Button>
      </form>
    </AuthCard>
  );
};

export default ResetPassword;
