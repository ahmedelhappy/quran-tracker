// One page's annotations, as the look-ups drawing the page needs. A highlight tints its verse, or
// some words of it when it names them; a hard flag without a verse is the whole page's.
export const pageMarks = (annotations) => {
  const ofKind = (kind) => annotations.filter((a) => a.kind === kind);
  const versesOf = (kind) => new Set(ofKind(kind).map((a) => a.verseKey).filter(Boolean));
  const highlights = ofKind('highlight');
  const covers = ({ wordFrom, wordTo }, position) =>
    wordFrom == null || wordTo == null || (position >= wordFrom && position <= wordTo);
  return {
    colorOf: (verseKey, position) =>
      highlights.find((h) => h.verseKey === verseKey && covers(h, position))?.color ?? null,
    noteVerses: versesOf('note'),
    hardVerses: versesOf('hard'),
    pageIsHard: ofKind('hard').some((a) => !a.verseKey),
    ink: ofKind('drawing')[0]?.strokes ?? [],
    texts: ofKind('text'),
  };
};

// How much of a run of verses each colour covers, and the hard flag: 'all', 'some' or 'none'.
//   verses   [{ verseKey, page }]
// Only the oldest mark of a kind counts for a verse, as the server reads its state.
export const marksOfRun = (verses, annotations) => {
  const keyOf = (page, verseKey, kind) => `${page}|${verseKey}|${kind}`;
  const first = new Map();
  for (const a of annotations) {
    const key = keyOf(a.pageNumber, a.verseKey ?? '', a.kind);
    if (!first.has(key)) first.set(key, a);
  }
  const marksOf = (kind) => verses.map((v) => first.get(keyOf(v.page, v.verseKey, kind))).filter(Boolean);
  const cover = (count) => (count === 0 ? 'none' : count === verses.length ? 'all' : 'some');

  const colors = {};
  for (const { color } of marksOf('highlight')) colors[color] = (colors[color] ?? 0) + 1;
  for (const color of Object.keys(colors)) colors[color] = cover(colors[color]);
  return { colors, hard: cover(marksOf('hard').length) };
};
