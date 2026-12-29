import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import AuthCard from '../components/AuthCard';
import NewPasswordFields from '../components/NewPasswordFields';
import Button from '../components/ui/Button';
import Field from '../components/ui/Field';
import FormError from '../components/ui/FormError';
import { inputCls, linkCls } from '../components/ui/styles';
import { useAuth } from '../hooks/useAuth';
import { useFormError } from '../hooks/useFormError';
import { newPasswordError } from '../utils/passwordRules';

const Register = () => {
  const { register } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);
  const errors = useFormError({ formErrorId: 'register-error' });
  const change = (changed) => { setForm((current) => ({ ...current, ...changed })); errors.clear(); };

  const submit = async (e) => {
    e.preventDefault();
    errors.clear();
    const problem = newPasswordError(form.password, form.confirmPassword);
    if (problem) { errors.fail(problem.field, t(problem.messageKey)); return; }
    setLoading(true);
    const result = await register(form.name.trim(), form.email, form.password);
    setLoading(false);
    if (result.success) navigate('/onboarding');
    else errors.fail('form', result.message || t('auth.registrationFailed'));
  };

  return (
    <AuthCard
      title={t('auth.createAccount')}
      after={<>{t('auth.haveAccount')}{' '}<Link to="/login" className={linkCls}>{t('auth.login')}</Link></>}
    >
      <form onSubmit={submit} className="space-y-4">
        <Field id="fullName" label={t('auth.name')}>
          <input id="fullName" type="text" autoComplete="name" value={form.name} onChange={(e) => change({ name: e.target.value })} required className={inputCls} />
        </Field>
        <Field id="email" label={t('auth.email')}>
          <input
            id="email" type="email" autoComplete="email" {...errors.inputProps('email')} value={form.email}
            onChange={(e) => change({ email: e.target.value })} placeholder={t('auth.emailPlaceholder')} required className={inputCls}
          />
        </Field>
        <NewPasswordFields label={t('auth.password')} form={form} onChange={change} errors={errors} />
        <FormError id="register-error">{errors.messageOf('form')}</FormError>
        <Button type="submit" size="lg" loading={loading} className="w-full">{t('auth.createAccount')}</Button>
      </form>
    </AuthCard>
  );
};

export default Register;
