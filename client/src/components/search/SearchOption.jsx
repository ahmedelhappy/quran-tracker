import { keepFocus } from './keepFocus';

export function GroupHead({ className = '', ...rest }) {
  return <div className={`px-4 pt-3 pb-1 text-caption text-muted ${className}`} {...rest} />;
}

// One line of a list the search box walks with the arrow keys (`list`: hooks/search/*Options, whose
// `choices` say what choosing each line does).
export default function SearchOption({ list: { active, choices }, index, className = '', ...rest }) {
  const isActive = index === active.index;
  return (
    <div
      id={active.idOf(index)}
      role="option"
      aria-selected={isActive}
      className={`w-full text-start px-4 cursor-pointer transition-colors ${isActive ? 'bg-subtle' : 'hover:bg-subtle'} ${className}`}
      onMouseDown={keepFocus}
      onMouseMove={() => { if (!isActive) active.pick(index); }}
      onClick={choices[index]}
      {...rest}
    />
  );
}
