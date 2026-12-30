import { useTranslation } from 'react-i18next';
import PasswordField from './ui/PasswordField';

// A new password, typed twice (`errors`: hooks/useFormError.js; `form`: { password, confirmPassword }).
export default function NewPasswordFields({ label, form, onChange, errors }) {
  const { t } = useTranslation();
  const boxProps = (field) => ({
    field, errors, isNew: true, isRequired: true, value: form[field], onChange: (text) => onChange({ [field]: text }),
  });
  return (
    <>
      <PasswordField label={label} showsRule {...boxProps('password')} />
      <PasswordField label={t('auth.confirmPassword')} {...boxProps('confirmPassword')} />
    </>
  );
}
