// Dragging one row of a list past the others, as numbers (pure functions).
//
// A drag is { from, mids, slot }: the row's place, the middle of every row as the drag began, and how
// far a row moves to make room (its height and the gap under it).

// Where the row is once it was pulled `pulled` pixels: `dy`, kept within half a slot of either end of
// the list, and `to`, its new place: as many rows are above it as have their middle above its own.
export const pull = ({ from, mids, slot }, pulled) => {
  const highest = mids[0] - mids[from] - slot / 2;
  const lowest = mids.at(-1) - mids[from] + slot / 2;
  const dy = Math.min(lowest, Math.max(highest, pulled));
  const middle = mids[from] + dy;
  const isAbove = (mid, i) => (i < from ? mid <= middle : i > from && mid < middle);
  return { dy, to: mids.filter(isAbove).length };
};

// How far row `i` is drawn from its place meanwhile: the dragged one follows the pointer, and the
// ones it has passed slide one slot the other way.
export const shiftOf = (i, { from, to, dy, slot }) => {
  if (i === from) return dy;
  if (i > from && i <= to) return -slot;
  if (i < from && i >= to) return slot;
  return 0;
};

export const moved = (list, from, to) => {
  const rest = list.filter((_, i) => i !== from);
  return [...rest.slice(0, to), list[from], ...rest.slice(to)];
};
