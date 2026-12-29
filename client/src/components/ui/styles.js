// Class strings shared by more than one part. In a file of their own because a
// component file may only export components (Fast Refresh).

// A finger needs 44 px (WCAG 2.5.5, Apple and Material guidance); a mouse does
// not, and a dense toolbar of 44 px buttons would crowd a desktop screen.
export const TOUCH = 'pointer-coarse:min-h-11 pointer-coarse:min-w-11';

const BUTTON_BASE =
  'inline-flex items-center justify-center font-semibold rounded-xl whitespace-nowrap select-none transition-colors forced-colors:border ' +
  'disabled:opacity-50 disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:cursor-not-allowed';
const BUTTON_SIZE = {
  sm: 'h-9 px-3 text-caption gap-1.5 pointer-coarse:h-11',
  md: 'h-10 px-4 text-sm gap-2 pointer-coarse:h-11',
  lg: 'h-12 px-6 text-base gap-2',
};
const BUTTON_VARIANT = {
  // One of these per card or bar, at most: it is the thing to do here.
  primary: 'bg-brand text-white hover:bg-brand-hover',
  secondary: 'bg-surface text-ink border border-line-strong hover:bg-subtle',
  ghost: 'text-brand-ink hover:bg-brand-soft',
  danger: 'bg-danger text-white hover:bg-danger-hover',
  dangerOutline: 'text-danger-ink border border-danger-line hover:bg-danger-soft',
};
export const buttonCls = ({ variant = 'primary', size = 'md', className = '' } = {}) =>
  `${BUTTON_BASE} ${BUTTON_SIZE[size]} ${BUTTON_VARIANT[variant]} ${className}`;

export const cardCls = 'bg-surface border border-line rounded-2xl';

// 16 px text on touch: iOS zooms the page into any field with smaller text.
export const inputCls =
  'w-full h-11 rounded-xl border border-field bg-surface px-3.5 text-ui pointer-coarse:text-base text-ink ' +
  'placeholder:text-muted focus:border-brand-ink focus-visible:outline-offset-[-1px]! ' +
  'aria-invalid:border-danger [&[readonly]]:bg-subtle [&[readonly]]:text-ink-2';

// The same field where space is tight (the timer).
export const smallInputCls =
  'h-8 pointer-coarse:h-11 rounded-lg border border-field bg-surface px-1 text-sm text-ink ' +
  'focus:border-brand-ink focus-visible:outline-offset-[-1px]! disabled:opacity-50';

// A native <select>: the platform's own list, with our outline and one chevron
// (.select-chevron in index.css; the browsers' own arrows differ and ignore RTL).
export const selectCls = `${inputCls} select-chevron appearance-none pe-10 cursor-pointer`;

// A text link that sits in a sentence or under a form.
export const linkCls = 'font-semibold text-brand-ink underline underline-offset-4 decoration-brand-line hover:decoration-brand-ink transition-colors';
