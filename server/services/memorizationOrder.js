// What to memorize next: the order a person walks the mushaf in, and the items
// served from it. Pure (no queries), and the one source for today's plan, the week
// ahead and the assistant, so all three name the same page.

const structure = require('../seed/data/quranStructure.json');
const { TOTAL_PAGES } = require('../utils/pageNumbers');
const { PAGE_BY_NUMBER, isFullPage, remainderRanges } = require('../utils/segments');

const SURAHS = 114;

// "From the end" goes surah by surah backward (114 to 1), but forward inside each
// surah, so a long surah is still memorized from its beginning: walking the pages
// 604 to 1 would start it at its last page and break the recitation. A page shared
// by several surahs is taken by the first of them the walk reaches. That keeps the
// start of the walk at 604, 603, 602 and only reorders inside long surahs (Al-Mulk
// gives 562, then 563).
const FROM_END_ORDER = (() => {
  const pagesBySurah = Array.from({ length: SURAHS + 1 }, () => []);
  for (const { pageNumber, surahs } of structure) {
    for (const { number } of surahs) pagesBySurah[number].push(pageNumber);
  }
  return [...new Set(pagesBySurah.reverse().flat())];
})();
const FROM_END_POSITION = new Map(FROM_END_ORDER.map((page, i) => [page, i]));

// Pages walked from `start` to reach `page`, going on from page 1 after the last.
const stepsFrom = (start, page) => (((page - start) % TOTAL_PAGES) + TOTAL_PAGES) % TOTAL_PAGES;

// Every page in the order this person memorizes them. From the start that is 1 to
// 604, or from a page of their own round to the one before it, so the pages they
// skipped come last. (There is no such page for "from the end": the app offers it
// only with the other direction.)
const walkOrder = (user) => {
  if (user.memorizationDirection === 'fromEnd') return FROM_END_ORDER;
  const start = user.newMemorizationStartPage || 1;
  return Array.from({ length: TOTAL_PAGES }, (_, i) => ((start - 1 + i) % TOTAL_PAGES) + 1);
};

// How far along that walk a page is: 0 for its first page.
const walkPosition = (user, page) => (user.memorizationDirection === 'fromEnd'
  ? FROM_END_POSITION.get(page) ?? 0
  : stepsFrom(user.newMemorizationStartPage || 1, page));

const isHalfPagePlan = (user) => user.dailyNewPages < 1;

// What is memorized already, as the walk needs it: the whole pages, and the verse
// ranges of the pages known in part.
const coverageOf = (rows) => ({
  full: new Set(rows.filter(isFullPage).map((row) => row.pageNumber)),
  partial: new Map(rows.filter((row) => !isFullPage(row)).map((row) => [row.pageNumber, row.segments])),
});

const partOf = (pageNumber, verseKeys, [from, to], half) =>
  ({ pageNumber, fromVerseKey: verseKeys[from], toVerseKey: verseKeys[to], half });

// Everything left to memorize, in walk order. A page known in part always gives the
// rest of itself before the walk moves on, on a whole-page plan too: someone who
// goes from half a page a day to a whole one finishes the page they are on, and no
// half is ever skipped. A fresh page is one item, { pageNumber } alone, or on a
// half-page plan two: each half of its verses.
function* itemsLeft(user, { full, partial }) {
  for (const pageNumber of walkOrder(user)) {
    if (full.has(pageNumber)) continue;
    const { verseKeys } = PAGE_BY_NUMBER.get(pageNumber);
    const known = partial.get(pageNumber);
    if (known) {
      const [rest] = remainderRanges(verseKeys, known);
      if (rest) yield partOf(pageNumber, verseKeys, rest, 2);
    } else if (isHalfPagePlan(user)) {
      const middle = Math.ceil(verseKeys.length / 2);
      yield partOf(pageNumber, verseKeys, [0, middle - 1], 1);
      if (middle < verseKeys.length) yield partOf(pageNumber, verseKeys, [middle, verseKeys.length - 1], 2);
    } else {
      yield { pageNumber };
    }
  }
}

const nextNewItems = (user, coverage, count) => itemsLeft(user, coverage).take(count).toArray();

module.exports = { stepsFrom, walkPosition, isHalfPagePlan, coverageOf, nextNewItems };
