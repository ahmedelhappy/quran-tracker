import { useId, useState } from 'react';
import { FiChevronDown } from 'react-icons/fi';

// A part of a page that is folded until asked for: its name, a short summary of
// what is inside, a chevron. Controlled with `open` / `onOpenChange`, or left to
// itself with `defaultOpen`. `unmount={false}` keeps the content alive while it
// is folded (a running timer).
export default function Disclosure({
  title, summary, open: controlled, onOpenChange, defaultOpen = false, icon: Icon, level = 2,
  className = '', titleClassName = 'text-ui', buttonClassName = '', bodyClassName = '', children, ...rest
}) {
  const [own, setOwn] = useState(defaultOpen);
  const open = controlled ?? own;
  const id = useId();
  const Heading = level ? `h${level}` : 'div';
  const toggle = () => { if (controlled === undefined) setOwn(!open); onOpenChange?.(!open); };
  return (
    <div className={className} {...rest}>
      <Heading>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          className={`w-full flex items-center gap-2 text-start min-h-11 ${buttonClassName}`}
        >
          {Icon && <Icon className="w-4 h-4 shrink-0 text-brand-ink" aria-hidden="true" />}
          <span className={`grow min-w-0 ${titleClassName} font-semibold text-ink`}>{title}</span>
          {summary && <span className="shrink-0 inline-flex items-center text-caption text-muted">{summary}</span>}
          <FiChevronDown className={`w-4 h-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </Heading>
      {open && <div id={id} className={bodyClassName}>{children}</div>}
    </div>
  );
}
