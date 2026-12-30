import { FiAlertCircle } from 'react-icons/fi';

// What went wrong with a whole form, above its button. role="alert", so it is
// read out the moment it appears; fields can point at `id` as well.
export default function FormError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="flex items-start gap-2 rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger-ink">
      <FiAlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
