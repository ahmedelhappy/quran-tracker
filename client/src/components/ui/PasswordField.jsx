import Field from './Field';
import PasswordInput from './PasswordInput';
import PasswordRule from './PasswordRule';

// A password box with its label and its error (`errors`: hooks/useFormError.js). A new password says
// its rule under the box; the browser is told which kind it is, so it offers to fill or to make one.
export default function PasswordField({
  field, label, errors, value, onChange, isNew = false, isRequired = false, showsRule = false,
}) {
  const id = errors.idOf(field);
  const helpId = showsRule ? `${id}-help` : undefined;
  return (
    <Field id={id} label={label} error={errors.messageOf(field)} help={showsRule && <PasswordRule id={helpId} value={value} />}>
      <PasswordInput
        id={id}
        autoComplete={isNew ? 'new-password' : 'current-password'}
        required={isRequired}
        {...errors.inputProps(field, helpId)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </Field>
  );
}
