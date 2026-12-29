import { useTranslation } from 'react-i18next';
import Field from '../ui/Field';
import { inputCls } from '../ui/styles';

// The name others see on the leaderboard (`publicName`: hooks/usePublicName.js), with its button beside
// it.
export default function PublicNameField({ publicName: { fieldId, name, error, change }, children }) {
  const { t } = useTranslation();
  return (
    <Field id={fieldId} label={t('settings.community.publicName')} error={error} help={t('settings.community.publicNameHelp')}>
      <div className="flex gap-2">
        <input
          id={fieldId}
          type="text"
          autoComplete="off"
          maxLength={30}
          value={name}
          onChange={(e) => change(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${fieldId}-${error ? 'error' : 'help'}`}
          className={`${inputCls} min-w-0`}
        />
        {children}
      </div>
    </Field>
  );
}
