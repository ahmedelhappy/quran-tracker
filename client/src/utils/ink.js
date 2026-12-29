// A page's drawing as a list of strokes: comparing two of them, and merging two edits.

// Strokes have no ids, so one is known by its content. Coordinates are rounded to 0.1 on both
// sides (MushafDrawLayer and the server), so the same stroke compares equal.
const strokeKey = (s) => JSON.stringify([s.tool, s.color, s.width, s.points]);

// Whether two drawings hold the same strokes, in any order.
export const sameInk = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  const keys = a.map(strokeKey).sort();
  return b.map(strokeKey).sort().every((k, i) => k === keys[i]);
};

// Merge two edits of one page's ink that started from the same saved drawing: `base` (what
// both started from), `mine` (this tab's working copy) and `theirs` (what the server holds
// now). The result is theirs, minus what was erased here, plus what was drawn here, so
// neither side's new strokes are lost and an erase made here still takes.
export const mergeInk = (base, mine, theirs) => {
  const baseKeys = new Set(base.map(strokeKey));
  const mineKeys = new Set(mine.map(strokeKey));
  const erasedHere = new Set([...baseKeys].filter((k) => !mineKeys.has(k)));
  const kept = theirs.filter((s) => !erasedHere.has(strokeKey(s)));
  const keptKeys = new Set(kept.map(strokeKey));
  const drawnHere = mine.filter((s) => !baseKeys.has(strokeKey(s)) && !keptKeys.has(strokeKey(s)));
  return [...kept, ...drawnHere];
};
