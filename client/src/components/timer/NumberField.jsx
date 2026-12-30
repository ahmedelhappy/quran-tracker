import WholeNumber from '../ui/WholeNumber';

// The timer's small number box: entering it selects all of it, and Enter leaves it.
export default function NumberField(props) {
  return (
    <WholeNumber
      size="sm"
      className="w-12"
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      {...props}
    />
  );
}
