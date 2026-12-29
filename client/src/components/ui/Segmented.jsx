// A short row of choices of which one is on: 2 to 5 options, one or two words
// each. Toggle buttons in a named group (aria-pressed), so each option says
// whether it is the one showing.
const SIZE = {
  sm: 'min-h-8 text-caption pointer-coarse:min-h-11',
  md: 'min-h-9 text-sm pointer-coarse:min-h-11',
};
// Sharing out a full row, the words get all the room, and smaller print on the
// narrowest phones; on its own, the padding does.
const PAD = { sm: 'px-3', md: 'px-4' };

export default function Segmented({ options, value, onChange, label, size = 'md', full = false, className = '', disabled = false, ...rest }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`${full ? 'flex w-full' : 'inline-flex max-w-full'} gap-0.5 rounded-xl bg-sunken p-1 ${className}`}
      {...rest}
    >
      {options.map(({ value: v, label: text, icon: Icon, ariaLabel }) => {
        const on = v === value;
        return (
          <button
            key={String(v)}
            type="button"
            disabled={disabled}
            onClick={() => onChange(v)}
            aria-pressed={on}
            aria-label={ariaLabel}
            className={`${full ? 'flex-1 min-w-0 max-[360px]:text-caption' : PAD[size]} inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors disabled:opacity-50 ${SIZE[size]} ${
              on ? 'bg-raised text-ink shadow-sm' : 'text-ink-2 hover:text-ink'
            }`}
          >
            {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
            <span className="truncate">{text}</span>
          </button>
        );
      })}
    </div>
  );
}
