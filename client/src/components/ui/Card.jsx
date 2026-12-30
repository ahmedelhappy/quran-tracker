import { Children } from 'react';
import InfoHint from '../InfoHint';
import { cardCls } from './styles';

// The space around the heading row. A card may be that row alone (a folded form): no gap for a body then.
const headSpace = (isPadded, hasBody) => {
  if (!isPadded) return 'px-4 sm:px-6 pt-4 sm:pt-5';
  return hasBody ? 'mb-4' : '';
};

// A white panel with an optional heading row: title, one hint, one action.
// `as` defaults to a section; `level` is the heading's level on the page.
export default function Card({
  title, hint, action, level = 2, as = 'section', padded = true, className = '', bodyClassName = '', titleId, children, ...rest
}) {
  const Tag = as;
  const Heading = `h${level}`;
  const hasBody = Children.toArray(children).length > 0;
  const padding = padded ? `p-4 sm:p-6 ${title ? 'sm:pt-5' : ''}` : '';
  return (
    <Tag className={`${cardCls} ${padding} ${className}`} {...rest}>
      {(title || action) && (
        <div className={`flex items-center justify-between gap-3 min-h-9 ${headSpace(padded, hasBody)}`}>
          <div className="flex items-center gap-1.5 min-w-0">
            <Heading id={titleId} className="text-base sm:text-lg font-semibold text-ink">{title}</Heading>
            {hint && <InfoHint text={hint} label={typeof title === 'string' ? title : undefined} />}
          </div>
          {action}
        </div>
      )}
      {bodyClassName ? <div className={bodyClassName}>{children}</div> : children}
    </Tag>
  );
}
