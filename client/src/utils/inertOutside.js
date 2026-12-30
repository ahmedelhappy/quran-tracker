// How many open modals have asked for each element to be inert. A count, not a flag: a question asked over
// a sheet puts some of the same elements to sleep, and closing it must not wake what the sheet still needs
// asleep.
const sleepers = new Map();

const SKIPPED_TAGS = ['SCRIPT', 'STYLE', 'LINK', 'TEMPLATE'];
const KEPT = 'data-dialog-keep';

// Makes everything outside `el` inert (every sibling of it and of each of its ancestors, up to <body>), so
// that neither Tab nor a screen reader's cursor can wander behind a modal dialog. Answers a function that
// wakes it all up again.
//
// Left alone: what was already inert for another reason, and so is never woken by this; and what is marked
// `data-dialog-keep`: the backdrop, which closes the dialog on a click, and the toasts, which must still be
// announced and clickable meanwhile.
//
// A sibling that only CONTAINS a kept element is not put to sleep whole: everything in it is, but for the
// path to that element. A dialog portaled to <body> (the how-to-memorize guide) has all of #root beside it,
// the toasts included, and putting #root to sleep silenced every toast for as long as the guide was open.
export const inertOutside = (el) => {
  const mine = [];
  const sleep = (sibling) => {
    const count = sleepers.get(sibling) ?? 0;
    if (count === 0) sibling.setAttribute('inert', '');
    sleepers.set(sibling, count + 1);
    mine.push(sibling);
  };
  const isAsleepAnyway = (sibling) => sibling.hasAttribute('inert') && !sleepers.has(sibling);
  const sweep = (parent, skipped) => {
    for (const sibling of parent.children) {
      if (sibling === skipped || sibling.hasAttribute(KEPT) || SKIPPED_TAGS.includes(sibling.tagName)) continue;
      if (isAsleepAnyway(sibling)) continue;
      if (sibling.querySelector(`[${KEPT}]`)) sweep(sibling, null);
      else sleep(sibling);
    }
  };
  for (let node = el; node.parentElement && node !== document.body; node = node.parentElement) {
    sweep(node.parentElement, node);
  }

  return () => {
    for (const sibling of mine) {
      const count = sleepers.get(sibling) - 1;
      if (count > 0) { sleepers.set(sibling, count); continue; }
      sleepers.delete(sibling);
      sibling.removeAttribute('inert');
    }
  };
};
