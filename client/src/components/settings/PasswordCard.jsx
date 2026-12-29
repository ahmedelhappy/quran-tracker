import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useFormError } from '../../hooks/useFormError';
import { useToast } from '../../hooks/useToast';
import { apiErrorMessage } from '../../utils/apiError';
import { newPasswordError } from '../../utils/passwordRules';
import Button from '../ui/Button';
import Card from '../ui/Card';
import FormError from '../ui/FormError';
import PasswordField from '../ui/PasswordField';

// The field each of the server's password refusals is about (server/
// controllers/accountController.js changePassword, utils/passwordPolicy.js).
const FIELD_OF_CODE = {
  PASSWORD_FIELDS_REQUIRED: 'current',
  WRONG_PASSWORD: 'current',
  PASSWORD_TOO_SHORT: 'password',
  PASSWORD_TOO_LONG: 'password',
  PASSWORD_UNCHANGED: 'password',
};
const IDS = { current: 'settings-pw-current', password: 'settings-pw-newPw', confirmPassword: 'settings-pw-confirm' };
const idOf = (field) => IDS[field];
const FIELDS = Object.keys(IDS);
const EMPTY = { current: '', password: '', confirmPassword: '' };

// { field, messageKey } of the first thing wrong, or null.
const problemWith = ({ current, password, confirmPassword }) => {
  const missing = FIELDS.find((field) => !{ current, password, confirmPassword }[field]);
  if (missing) return { field: missing, messageKey: 'settings.password.allRequired' };
  const problem = newPasswordError(password, confirmPassword);
  if (problem) return problem;
  return password === current ? { field: 'password', messageKey: 'settings.password.mustDiffer' } : null;
};

// One button until it is wanted; then the three fields, and back again once the
// password has changed.
export default function PasswordCard() {
  const { showToast } = useToast();
  const { t } = useTranslation();
  const { changePassword } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [isSaving, setIsSaving] = useState(false);
  const errors = useFormError({ idOf });
  const openRef = useRef(null);

  const open = () => {
    flushSync(() => setIsOpen(true));
    document.getElementById(idOf('current'))?.focus();
  };
  const close = () => {
    flushSync(() => { setIsOpen(false); setForm(EMPTY); errors.clear(); });
    openRef.current?.focus();
  };

  const submit = async (e) => {
    e.preventDefault();
    errors.clear();
    const problem = problemWith(form);
    if (problem) { errors.fail(problem.field, t(problem.messageKey)); return; }
    setIsSaving(true);
    try {
      // Keeps this session signed in (it stores the fresh token); other devices
      // are signed out, which the success message says. Without a fresh token
      // this session is signed out too, and the message says that instead.
      const { signedOut } = await changePassword(form.current, form.password);
      showToast(t(signedOut ? 'settings.password.successSignIn' : 'settings.password.success'), 'success');
      close();
    } catch (err) {
      errors.fail(FIELD_OF_CODE[err?.response?.data?.code] ?? 'form', apiErrorMessage(err, t, 'settings.password.failed'));
    } finally {
      setIsSaving(false);
    }
  };

  // A field's own error goes as soon as it is typed in; another's stays.
  const boxProps = (field) => ({
    field, errors,
    value: form[field],
    onChange: (text) => {
      setForm((current) => ({ ...current, [field]: text }));
      if (errors.messageOf(field)) errors.clear();
    },
  });

  return (
    <Card
      title={t('settings.password.title')}
      action={!isOpen && <Button ref={openRef} variant="secondary" size="sm" onClick={open}>{t('settings.password.change')}</Button>}
    >
      {isOpen && (
        <form onSubmit={submit} className="space-y-4 max-w-sm">
          <PasswordField label={t('settings.password.current')} {...boxProps('current')} />
          <PasswordField label={t('auth.reset.newPassword')} isNew showsRule {...boxProps('password')} />
          <PasswordField label={t('auth.confirmPassword')} isNew {...boxProps('confirmPassword')} />
          <FormError>{errors.messageOf('form')}</FormError>
          <div className="flex gap-2">
            <Button type="submit" loading={isSaving}>{t('settings.password.change')}</Button>
            <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
          </div>
        </form>
      )}
    </Card>
  );
}
