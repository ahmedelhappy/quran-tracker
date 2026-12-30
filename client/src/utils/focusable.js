const FOCUSABLE = [
  'a[href]', 'area[href]', 'button:not([disabled])', 'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])', 'textarea:not([disabled])', 'iframe', 'audio[controls]', 'video[controls]',
  '[contenteditable="true"]', '[tabindex]:not([tabindex="-1"])',
].join(',');

// What Tab can land on inside `root`, in its order. Whether something is drawn at all (display: none, a
// closed <details>) is asked only where there is a layout to ask: jsdom has none.
const focusableIn = (root) => [...root.querySelectorAll(FOCUSABLE)].filter((el) => {
  if (el.closest('[inert], [hidden], [aria-hidden="true"]')) return false;
  return typeof el.checkVisibility === 'function' ? el.checkVisibility() : true;
});

// For a Tab or Shift+Tab pressed in `root`: past either end it goes around to the other, instead of out.
export const keepTabInside = (e, root) => {
  const items = focusableIn(root);
  if (!items.length) {
    e.preventDefault();
    root.focus();
    return;
  }
  const [first, last] = [items[0], items.at(-1)];
  const from = document.activeElement;
  const isAtEnd = e.shiftKey ? from === first || from === root : from === last;
  if (!isAtEnd && root.contains(from)) return;
  e.preventDefault();
  (e.shiftKey ? last : first).focus();
};
