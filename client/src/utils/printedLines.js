// The 15 lines of a printed page, out of its verses' words (pure functions).
//
// The API says which line each word is on and leaves out what is not a verse: the plates with the
// surahs' names and the basmalas. They are the blank lines above a surah's first verse, and when a
// surah opens at the very top of a page, part of its header is at the foot of the page before
// (An-Nisa: its plate on 76:15, its basmala on 77:1).
import { SURAH_PAGES } from '../data/surahPages';

export const LINES_PER_PAGE = 15;

// The first spread (Al-Fatihah and the opening of Al-Baqarah) is ornamental: centred, and not a
// 15-line grid.
export const isOrnamental = (page) => page <= 2;

// Page number → the FIRST surah that starts on it. Where several short ones begin, only the top one's
// header can reach onto the page before.
const SURAH_OPENING = new Map([...SURAH_PAGES].reverse().map(({ start, number }) => [start, number]));

// A surah's header from its first verse UPWARD. Al-Fatihah has its basmala as verse 1 of the text, and
// At-Tawbah has none.
const headerOf = (surahNumber) => {
  const parts = surahNumber === 1 || surahNumber === 9 ? ['surah'] : ['basmala', 'surah'];
  return parts.map((type) => ({ type, surahNumber }));
};

// The words that sit on THIS page: a verse can go on over a page break.
const wordsOn = (page, verses) => verses.flatMap(({ words }) => words).filter((word) => word.page === page);

// The line each surah that begins on this page begins on.
const openingLines = (page, verses) => {
  const lines = new Map();
  for (const { surahNumber, ayahNumber, lineNumber } of wordsOn(page, verses)) {
    if (ayahNumber === 1 && !lines.has(surahNumber)) lines.set(surahNumber, lineNumber);
  }
  return lines;
};

// Puts the parts of a header on the free lines from `line` up, and stops where one is taken.
const putUpward = (rows, parts, line) => {
  for (let i = 0; i < parts.length && line - i >= 1 && !rows.has(line - i); i++) rows.set(line - i, parts[i]);
};

// Whether the header of the surah that opens the next page may begin at the foot of this one: there is
// a blank line there, under the end of the surah before it. (A surah that starts lower on the next page
// has its header there.)
export const mayHoldNextHeader = (page, verses) => {
  const next = SURAH_OPENING.get(page + 1);
  if (!next) return false;
  const last = wordsOn(page, verses).reduce((a, b) => (b.lineNumber > a.lineNumber ? b : a), { lineNumber: 0 });
  return last.lineNumber < LINES_PER_PAGE && last.surahNumber === next - 1;
};

// The parts of that header that have no room above the surah's first verse on its own page.
const overflowFrom = (page, verses) => {
  const surahNumber = SURAH_OPENING.get(page);
  const first = openingLines(page, verses).get(surahNumber);
  if (first === undefined) return [];
  const taken = new Set(wordsOn(page, verses).map(({ lineNumber }) => lineNumber));
  let room = 0;
  while (first - room > 1 && !taken.has(first - room - 1)) room += 1;
  return headerOf(surahNumber).slice(room);
};

// All 15 rows in order, so that each can be drawn at its true printed row:
//   { lineNumber, type: 'ayah', words, centered } | { lineNumber, type: 'surah' | 'basmala', surahNumber }
//   | { lineNumber, type: 'blank' }
// The print leaves some rows empty. They are kept: dropping one would let the lines under it drift up.
//
// `nextVerses`: the next page's, when `mayHoldNextHeader`.
export const printedLines = (page, verses, nextVerses = null) => {
  const rows = new Map();
  for (const word of wordsOn(page, verses)) {
    if (!rows.has(word.lineNumber)) rows.set(word.lineNumber, { type: 'ayah', words: [] });
    rows.get(word.lineNumber).words.push(word);
  }
  // What runs off the top of the page went on the page before, and is drawn when THAT one is.
  for (const [surahNumber, line] of openingLines(page, verses)) putUpward(rows, headerOf(surahNumber), line - 1);
  if (nextVerses) putUpward(rows, overflowFrom(page + 1, nextVerses), LINES_PER_PAGE);

  const lines = Array.from({ length: LINES_PER_PAGE }, (_, i) => ({ lineNumber: i + 1, type: 'blank', ...rows.get(i + 1) }));
  // A line that ends a surah (the next row is a plate) is centred, like the print, so its words are not
  // stretched across the page.
  return lines.map((line, i) => (
    line.type === 'ayah' ? { ...line, centered: isOrnamental(page) || lines[i + 1]?.type === 'surah' } : line));
};
