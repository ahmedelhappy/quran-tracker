// The pages of the printed Madinah mushaf, ready to be drawn.
//
// The real 604-page / 15-lines-per-page mushaf can't be reproduced by flowing text: the line breaks are
// baked into the print. We reproduce it the way quran.com does: a glyph font per page (pageFonts.js),
// plus word data that says, for every word, which glyph to draw and which of the 15 lines it is on
// (verses.js, utils/printedLines.js).
import { isRequestFailure } from '../../utils/fetchWithTimeout';
import { LruCache } from '../../utils/lruCache';
import { isOrnamental, mayHoldNextHeader, printedLines } from '../../utils/printedLines';
import { reportError } from '../../utils/reportError';
import { isPageFontReady, registerPageFont } from './pageFonts';
import { fetchVerses } from './verses';

// A page is a few hundred word objects; this many covers two turns either way of a spread several times
// over, and a long session does not end up holding all 604.
const cache = new LruCache(40);
const building = new Map(); // page → its building on its way, shared by every caller

// The next page's verses, when the header of the surah that opens it may begin at the foot of this one.
//
// That only decides where a plate is drawn, so when the next page cannot be had this one is still shown,
// without the plate, as `isWhole: false`. Only a failed REQUEST is let through like that (offline, a
// timeout, a 5xx): anything else is a bug or a payload we cannot read, which would fail the same way next
// time, so it is reported and fails the page.
const readNext = async (page, verses) => {
  if (!mayHoldNextHeader(page, verses)) return { isWhole: true };
  try {
    return { nextVerses: await fetchVerses(page + 1), isWhole: true };
  } catch (error) {
    if (isRequestFailure(error)) return { isWhole: false };
    reportError(error, { source: 'mushaf', page, step: 'next-page header' });
    throw error;
  }
};

const build = async (page) => {
  const verses = await fetchVerses(page);
  const { nextVerses, isWhole } = await readNext(page, verses);
  const pageData = { page, verses, lines: printedLines(page, verses, nextVerses), ornamental: isOrnamental(page) };
  // Not kept without its plate: the next ask builds it again once the next page loads.
  if (isWhole) cache.set(page, pageData);
  return pageData;
};

export const fetchMushafPage = (page) => {
  const known = cache.get(page);
  if (known) return Promise.resolve(known);
  if (!building.has(page)) building.set(page, build(page).finally(() => building.delete(page)));
  return building.get(page);
};

// A page that is in memory already, else null.
export const peekMushafPage = (page) => cache.get(page) ?? null;

// Everything these pages need to be drawn THIS frame, their data and a font that can be used at once, or
// null if any of it is still to come. Registers the fonts as it goes.
export const takeReadyPages = (pages) => {
  const datas = pages.map(peekMushafPage);
  if (datas.includes(null) || !pages.every(isPageFontReady)) return null;
  pages.forEach(registerPageFont);
  return datas;
};
