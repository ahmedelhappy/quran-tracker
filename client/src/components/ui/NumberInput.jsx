import { useFmtNum } from '../../hooks/useFmtNum';
import { typedNumber } from '../../utils/formatNumber';
import { inputCls } from './styles';

// A field for a number, in the reader's own digits: it shows ٥٠ in Arabic, and takes
// either kind. (A type="number" field shows Western digits whatever the page's
// language, and silently drops a comma or a letter.)
//
// `value` is what is in the box, always in Western digits, and may be a number still
// being typed ("", "1."); onChange hands the same back. `decimal` allows a point.
export default function NumberInput({ value, onChange, decimal = false, className = inputCls, ...rest }) {
  const fmtNum = useFmtNum();
  return (
    <input
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      autoComplete="off"
      value={fmtNum(value ?? '')}
      onChange={(e) => onChange(typedNumber(e.target.value, { decimal }))}
      className={className}
      {...rest}
    />
  );
}
