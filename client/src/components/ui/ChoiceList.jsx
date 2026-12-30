const COLUMNS = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' };

// One choice out of a few that each need a few words of explanation: a plain
// radio group (real radio inputs, so the arrow keys and "2 of 4" come free),
// drawn as rows of one list. `meta` is a short value at the row's end.
export default function ChoiceList({ name, label, options, value, onChange, columns = 1, className = '' }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid gap-2 ${COLUMNS[columns]} ${className}`}
    >
      {options.map(({ value: v, label: text, description, meta }) => {
        const on = v === value;
        const id = `${name}-${v}`;
        return (
          <label
            key={v}
            htmlFor={id}
            className={`relative flex items-start gap-3 rounded-xl border px-4 py-3 cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-ink ${
              on ? 'border-brand bg-brand-soft' : 'border-line-strong hover:bg-subtle'
            }`}
          >
            <input
              id={id}
              type="radio"
              name={name}
              value={v}
              checked={on}
              onChange={() => onChange(v)}
              aria-describedby={description ? `${id}-desc` : undefined}
              className="mt-0.5 w-4.5 h-4.5 shrink-0 accent-brand outline-none!"
            />
            <span className="min-w-0 grow">
              <span className="flex items-baseline justify-between gap-3">
                <span className="text-ui font-medium text-ink">{text}</span>
                {meta && <span className="shrink-0 text-caption text-ink-2">{meta}</span>}
              </span>
              {description && <span id={`${id}-desc`} className="block mt-0.5 text-caption leading-snug text-ink-2">{description}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
