// The days someone practises on: seven chips, on or off. Real checkboxes, so
// each is read as "Mon, checked". The last day on cannot be turned off.
export default function DayPicker({ days, label }) {
  const onCount = days.filter((d) => d.on).length;
  return (
    <div role="group" aria-label={label} className="grid grid-cols-7 gap-1.5 max-w-md">
      {days.map(({ key, label: text, on, onToggle }) => (
        <label
          key={key}
          className={`relative flex items-center justify-center h-11 rounded-xl border text-caption font-semibold cursor-pointer select-none transition-colors forced-color-adjust-none has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-ink ${
            on ? 'bg-brand text-white border-brand' : 'bg-surface text-muted border-line-strong hover:bg-subtle'
          }`}
        >
          <input
            type="checkbox"
            checked={on}
            disabled={on && onCount === 1}
            onChange={onToggle}
            className="absolute inset-0 opacity-0 outline-none! cursor-pointer disabled:cursor-not-allowed"
          />
          {text}
        </label>
      ))}
    </div>
  );
}
