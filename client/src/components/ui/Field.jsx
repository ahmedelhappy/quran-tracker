import InfoHint from '../InfoHint';

function LineBelow({ id, help, error }) {
  if (error) return <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-danger-ink">{error}</p>;
  if (typeof help === 'string') return <p id={`${id}-help`} className="mt-1.5 text-sm text-muted">{help}</p>;
  return help;
}

// A form row: the label above, what is needed below it, and the problem in place
// of that once there is one. The input itself points at the two lines, by the ids
// they get here (aria-describedby={`${id}-error`} or `${id}-help`). `help` is text,
// or an element that carries its own id (PasswordRule). `aside` sits at the other
// end of the label's line.
export default function Field({ id, label, hint, aside, help, error, children, className = '' }) {
  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <span className="flex items-center gap-1">
          <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
          {hint && <InfoHint text={hint} label={label} />}
        </span>
        {aside}
      </div>
      {children}
      <LineBelow id={id} help={help} error={error} />
    </div>
  );
}
