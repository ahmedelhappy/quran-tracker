import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthCard from '../components/AuthCard';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import FormError from '../components/ui/FormError';
import PasswordInput from '../components/ui/PasswordInput';
import { inputCls, linkCls } from '../components/ui/styles';
import { useAuth } from '../hooks/useAuth';
import { usePasswordResetAvailable } from '../hooks/usePasswordResetAvailable';
import { safeReturnTo } from '../utils/returnTo';

// The shared account for having a look around. Its details used to be printed
// under the form for people to type in; they were always public.
const DEMO = { email: 'demo@qurantracker.com', password: 'demo123456' };

const Login = () => {
  const { login } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  // Signing in from a public page (the Library's nudge, or a session that expired
  // there) comes back to where the reader was.
  const [params] = useSearchParams();
  const afterLogin = safeReturnTo(params.get('returnTo')) ?? '/dashboard';
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(null); // null | 'form' | 'demo'
  // Why the sign-in failed, said above the button and tied to both fields
  // (aria-invalid + aria-describedby), so it is there for as long as it is true (M-12).
  const [error, setError] = useState(null);
  // "Forgot password?" only once the server says reset is on (H-06): until an
  // email provider is configured it is off, and the link would lead nowhere.
  const resetAvailable = usePasswordResetAvailable();
  const edit = (key) => (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setError(null); };

  const signIn = async ({ email, password }, from) => {
    setError(null);
    setLoading(from);
    const result = await login(email, password);
    setLoading(null);
    if (result.success) navigate(afterLogin);
    else setError({ from, message: result.message || t('auth.invalidCredentials') });
  };
  const invalid = error?.from === 'form' ? { 'aria-invalid': true, 'aria-describedby': 'login-error' } : {};

  return (
    <AuthCard
      title={t('auth.welcomeBack')}
      after={<>{t('auth.noAccount')}{' '}<Link to="/register" className={linkCls}>{t('auth.createAccount')}</Link></>}
    >
      <form onSubmit={(e) => { e.preventDefault(); signIn(form, 'form'); }} className="space-y-4">
        <Field id="email" label={t('auth.email')}>
          <input
            id="email" type="email" value={form.email} autoComplete="email" required {...invalid}
            onChange={edit('email')} placeholder={t('auth.emailPlaceholder')} className={inputCls}
          />
        </Field>
        <Field
          id="password"
          label={t('auth.password')}
          aside={resetAvailable === true && (
            <Link to="/forgot-password" state={{ email: form.email }} className="relative inline-flex items-center min-h-6 text-sm font-medium text-brand-ink hover:underline underline-offset-4 pointer-coarse:before:absolute pointer-coarse:before:-inset-x-2 pointer-coarse:before:-top-4 pointer-coarse:before:-bottom-1 pointer-coarse:before:content-['']">
              {t('auth.forgotPasswordLink')}
            </Link>
          )}
        >
          <PasswordInput
            id="password" value={form.password} autoComplete="current-password" required {...invalid}
            onChange={edit('password')}
          />
        </Field>
        <FormError id="login-error">{error?.message}</FormError>
        <Button type="submit" size="lg" loading={loading === 'form'} disabled={loading !== null} className="w-full">{t('auth.login')}</Button>
      </form>
      <Button variant="secondary" loading={loading === 'demo'} disabled={loading !== null} onClick={() => signIn(DEMO, 'demo')} className="mt-3 w-full">
        {t('auth.demo')}
      </Button>
    </AuthCard>
  );
};

export default Login;
