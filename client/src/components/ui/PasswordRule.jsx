import { useTranslation } from 'react-i18next';
import { FiCheck } from 'react-icons/fi';
import { newPasswordProblem, PASSWORD_MIN_LENGTH } from '../../utils/passwordRules';

// The rule for a new password, said before it is broken rather than after, and
// ticked off as soon as it is met.
export default function PasswordRule({ id, value }) {
  const { t } = useTranslation();
  const met = value !== '' && newPasswordProblem(value) === null;
  return (
    <p id={id} className={`mt-1.5 flex items-center gap-1.5 text-sm ${met ? 'text-brand-ink' : 'text-muted'}`}>
      {met && <FiCheck className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {t('auth.passwordRule', { min: PASSWORD_MIN_LENGTH })}
    </p>
  );
}
