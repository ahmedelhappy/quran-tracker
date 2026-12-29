import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { apiErrorMessage } from '../../utils/apiError';
import { newPasswordProblem } from '../../utils/passwordRules';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Field from '../ui/Field';
import FormError from '../ui/FormError';
import PasswordInput from '../ui/PasswordInput';
import PasswordRule from '../ui/PasswordRule';

// The field each of the server's password refusals is about (server/
// controllers/authController.js changePassword, utils/passwordPolicy.js).
const FIELD_OF_CODE = {
  PASSWORD_FIELDS_REQUIRED: 'current',
  WRONG_PASSWORD: 'current',
  PASSWORD_TOO_SHORT: 'newPw',
  PASSWORD_TOO_LONG: 'newPw',
  PASSWORD_UNCHANGED: 'newPw',
};
const idOf = (field) => `settings-pw-${field}`;
const EMPTY = { current: '', newPw: '', confirm: '' };

// One button until it is wanted; then the three fields, and back again once the
// password has changed.
export default function PasswordCard() {
  const { showToast } = useToast();
  const { t } = useTranslation();
  const { changePassword } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const openRef = useRef(null);
  // A problem is said next to the field it is about (aria-invalid +
  // aria-describedby) and that field takes focus, so a screen-reader user hears
  // what to fix where they fix it (M-12). That goes for the server's refusals too
  // — a wrong current password is the common one; one that is about no field (the
  // network) is said above the button instead, and focus stays put.
  const [error, setError] = useState(null); // { field, message } | null
  // Rendered before the focus moves (flushSync), so the field already carries
  // aria-invalid and its error when a screen reader lands on it.
  const fail = (field, message) => {
    flushSync(() => setError({ field, message }));
    if (field !== 'form') document.getElementById(idOf(field))?.focus();
  };
  const show = () => {
    flushSync(() => setOpen(true));
    document.getElementById(idOf('current'))?.focus();
  };
  const close = () => {
    flushSync(() => { setOpen(false); setForm(EMPTY); setError(null); });
    openRef.current?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const { current, newPw, confirm } = form;
    if (!current || !newPw || !confirm) {
      return fail(!current ? 'current' : !newPw ? 'newPw' : 'confirm', t('settings.password.allRequired'));
    }
    const problem = newPasswordProblem(newPw);
    if (problem) return fail('newPw', t(problem === 'tooShort' ? 'auth.passwordTooShort' : 'auth.passwordTooLong'));
    if (newPw !== confirm) return fail('confirm', t('auth.passwordsMismatch'));
    if (newPw === current) return fail('newPw', t('settings.password.mustDiffer'));

    setSaving(true);
    try {
      // Keeps this session signed in (it stores the fresh token); other devices
      // are signed out, which the success message says. Without a fresh token
      // this session is signed out too, and the message says that instead.
      const { signedOut } = await changePassword(current, newPw);
      showToast(t(signedOut ? 'settings.password.successSignIn' : 'settings.password.success'), 'success');
      close();
    } catch (err) {
      fail(FIELD_OF_CODE[err?.response?.data?.code] ?? 'form', apiErrorMessage(err, t, 'settings.password.failed'));
    } finally {
      setSaving(false);
    }
  };

  const field = (key, label, { help, ...input } = {}) => {
    const message = error?.field === key ? error.message : null;
    return (
      <Field id={idOf(key)} label={label} error={message} help={help}>
        <PasswordInput
          id={idOf(key)}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${idOf(key)}-error` : help ? `${idOf(key)}-help` : undefined}
          value={form[key]}
          onChange={(e) => { setForm((f) => ({ ...f, [key]: e.target.value })); if (message) setError(null); }}
          {...input}
        />
      </Field>
    );
  };

  return (
    <Card
      title={t('settings.password.title')}
      action={!open && <Button ref={openRef} variant="secondary" size="sm" onClick={show}>{t('settings.password.change')}</Button>}
    >
      {open && (
        <form onSubmit={handleSubmit} className="space-y-4 max-w-sm">
          {field('current', t('settings.password.current'), { autoComplete: 'current-password' })}
          {field('newPw', t('auth.reset.newPassword'), {
            autoComplete: 'new-password', help: <PasswordRule id={`${idOf('newPw')}-help`} value={form.newPw} />,
          })}
          {field('confirm', t('auth.confirmPassword'), { autoComplete: 'new-password' })}
          <FormError>{error?.field === 'form' ? error.message : null}</FormError>
          <div className="flex gap-2">
            <Button type="submit" loading={saving}>{t('settings.password.change')}</Button>
            <Button variant="ghost" onClick={close}>{t('common.cancel')}</Button>
          </div>
        </form>
      )}
    </Card>
  );
}
