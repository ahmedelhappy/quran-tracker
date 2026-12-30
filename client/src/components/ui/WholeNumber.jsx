import { useState } from 'react';
import NumberInput from './NumberInput';
import { inputCls, smallInputCls } from './styles';

// A whole number between two bounds, saved as it is typed once it is one: the box can
// be emptied on the way to another number, and goes back to the value when left.
export default function WholeNumber({ value, min, max, onChange, size, className = '', ...rest }) {
  const [draft, setDraft] = useState(null);
  const inRange = (text) => text !== '' && Number(text) >= min && Number(text) <= max;
  return (
    <NumberInput
      value={draft ?? value}
      aria-invalid={(draft !== null && draft !== '' && !inRange(draft)) || undefined}
      onChange={(text) => { setDraft(text); if (inRange(text)) onChange(Number(text)); }}
      onBlur={() => setDraft(null)}
      className={`${size === 'sm' ? smallInputCls : inputCls} text-center tabular-nums ${className}`}
      {...rest}
    />
  );
}
