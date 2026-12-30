import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { newPasswordProblem } from '../utils/passwordRules';
import AuthCard from '../components/AuthCard';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import FormError from '../components/ui/FormError';
import PasswordInput from '../components/ui/PasswordInput';
import PasswordRule from '../components/ui/PasswordRule';
import { inputCls, linkCls } from '../components/ui/styles';

const Register = () => {
  const { register } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  // What is wrong, said under the field it is about (or above the button, for a
  // refusal from the server) and tied to it with aria-invalid +
  // aria-describedby; the field takes focus (M-12).
  const [error, setError] = useState(null); // { field: 'password' | 'confirmPassword' | 'form', message } | null
  const set = (key) => (e) => { setForm(f => ({ ...f, [key]: e.target.value })); setError(null); };
  // Rendered before the focus moves (flushSync), so the field is already
  // invalid and described by its error when a screen reader lands on it.
  const fail = (field, message) => {
    flushSync(() => setError({ field, message }));
    if (field !== 'form') document.getElementById(field)?.focus();
  };
  const messageFor = (field) => (error?.field === field ? error.message : null);
  const props = (field, helpId) => {
    if (messageFor(field)) return { 'aria-invalid': true, 'aria-describedby': `${field}-error` };
    if (error?.field === 'form') return { 'aria-invalid': true, 'aria-describedby': 'register-error' };
    return helpId ? { 'aria-describedby': helpId } : {};
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const problem = newPasswordProblem(form.password);
    if (problem) { fail('password', t(problem === 'tooShort' ? 'auth.passwordTooShort' : 'auth.passwordTooLong')); return; }
    if (form.password !== form.confirm) { fail('confirmPassword', t('auth.passwordsMismatch')); return; }
    setLoading(true);
    const result = await register(form.name.trim(), form.email, form.password);
    setLoading(false);
    if (result.success) navigate('/onboarding');
    else fail('form', result.message || t('auth.registrationFailed'));
  };

  return (
    <AuthCard
      title={t('auth.createAccount')}
      after={<>{t('auth.haveAccount')}{' '}<Link to="/login" className={linkCls}>{t('auth.login')}</Link></>}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field id="fullName" label={t('auth.name')}>
          <input id="fullName" type="text" autoComplete="name" value={form.name} onChange={set('name')} required className={inputCls} />
        </Field>
        <Field id="email" label={t('auth.email')}>
          <input id="email" type="email" autoComplete="email" {...props('email')} value={form.email} onChange={set('email')} placeholder={t('auth.emailPlaceholder')} required className={inputCls} />
        </Field>
        <Field id="password" label={t('auth.password')} error={messageFor('password')} help={<PasswordRule id="password-help" value={form.password} />}>
          <PasswordInput id="password" autoComplete="new-password" {...props('password', 'password-help')} value={form.password} onChange={set('password')} required />
        </Field>
        <Field id="confirmPassword" label={t('auth.confirmPassword')} error={messageFor('confirmPassword')}>
          <PasswordInput id="confirmPassword" autoComplete="new-password" {...props('confirmPassword')} value={form.confirm} onChange={set('confirm')} required />
        </Field>
        <FormError id="register-error">{messageFor('form')}</FormError>
        <Button type="submit" size="lg" loading={loading} className="w-full">{t('auth.createAccount')}</Button>
      </form>
    </AuthCard>
  );
};

export default Register;
