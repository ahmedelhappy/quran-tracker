// A page's reading order, for the self-test: every glyph of `pageData.lines`, top line to
// bottom and right to left within a line (the order they are printed in), as a 0-based index.
//
//   indexOf      "verseKey:position" → index. A word sits on exactly one page, so the key is
//                unique within it.
//   verseRanges  verseKey → { first, last } index ON THIS PAGE: of a verse that crosses a page
//                break, only the words that sit here.
export const buildPageOrder = (pageData) => {
  const words = pageData.lines.filter((line) => line.type === 'ayah').flatMap((line) => line.words);
  const indexOf = new Map();
  const verseRanges = new Map();
  words.forEach(({ verseKey, position }, i) => {
    indexOf.set(`${verseKey}:${position}`, i);
    const range = verseRanges.get(verseKey);
    if (range) range.last = i;
    else verseRanges.set(verseKey, { first: i, last: i });
  });
  return { indexOf, verseRanges, total: words.length };
};
