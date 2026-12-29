import { useId } from 'react';
import InfoHint from '../InfoHint';

// One setting that is on or off, saved the moment it is flipped: its name, a
// line on what it does (shown, or behind a hint when `quiet`), and the switch.
// The whole row is not the target: a stray tap while scrolling must not flip it.
export default function Switch({ checked, onChange, label, description, quiet = false, disabled = false, className = '' }) {
  const id = useId();
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <div className="flex items-center gap-1">
          <p id={`${id}-label`} className="text-ui font-medium text-ink">{label}</p>
          {quiet && description && <InfoHint text={description} label={label} />}
        </div>
        {description && (
          <p id={`${id}-desc`} className={quiet ? 'sr-only' : 'text-sm text-muted mt-0.5'}>{description}</p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group relative inline-flex items-center justify-center shrink-0 h-8 w-12 pointer-coarse:h-11 disabled:opacity-50 forced-color-adjust-none"
      >
        {/* The track is drawn inside a taller button, so the target is bigger
            than the picture. On is a filled track AND a moved knob. */}
        <span className={`block h-6 w-11 rounded-full transition-colors ${checked ? 'bg-brand' : 'bg-field'}`} aria-hidden="true" />
        <span
          aria-hidden="true"
          className={`absolute top-1/2 -translate-y-1/2 start-[5px] h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5 rtl:-translate-x-5' : ''}`}
        />
      </button>
    </div>
  );
}
