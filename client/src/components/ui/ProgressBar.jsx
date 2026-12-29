// How far along something is. Named by `label`; `text` is what a screen reader
// hears instead of a bare percentage ("3 of 21 done").
export default function ProgressBar({ value, max = 100, label, text, className = 'h-2' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
      aria-valuetext={text}
      className={`w-full rounded-full bg-sunken overflow-hidden forced-color-adjust-none ${className}`}
    >
      <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}
