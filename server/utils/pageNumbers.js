// One rule for every page number that reaches the progress API: an integer from
// 1 to 604. The type gate in middleware/validate.js only checks "is it a number",
// and the schema's min/max never ran on upserts, so 1.5, 0, -5 and 99999 were all
// stored — one account reached 2,004 "pages" and the top of the leaderboard (M-01).

const { badRequest } = require('./httpError');

const MIN_PAGE = 1;
const MAX_PAGE = 604;
const TOTAL_PAGES = MAX_PAGE; // the mushaf has this many pages

const PAGE_RULE = `must be an integer between ${MIN_PAGE} and ${MAX_PAGE}`;

const isPageNumber = (n) => Number.isInteger(n) && n >= MIN_PAGE && n <= MAX_PAGE;

// A single page number from a request body, or null when it is not a valid page.
// A numeric string ("12") is accepted the way the type gate accepts it, but
// "4.5" is not a page any more than 4.5 is.
const toPageNumber = (value) => {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return isPageNumber(n) ? n : null;
};

// The page number a request names in `field`; anything else is refused with a 400.
const requirePage = (value, field, code) => {
  const page = toPageNumber(value);
  if (page === null) throw badRequest(`${field} ${PAGE_RULE}`, code);
  return page;
};

// The pages a request lists in `field`, each once. Every entry must be a valid page,
// and the list can hold no more entries than the mushaf has pages. A bad entry is
// refused, never dropped: a dropped one could delete the page the client meant.
const requirePageList = (list, field, code) => {
  if (!Array.isArray(list)) throw badRequest(`${field} must be an array`, code);
  if (list.length > MAX_PAGE) throw badRequest(`${field} cannot hold more than ${MAX_PAGE} pages`, code);
  const bad = list.find((n) => !isPageNumber(n));
  if (bad !== undefined) throw badRequest(`Every entry in ${field} ${PAGE_RULE} (got ${JSON.stringify(bad)})`, code);
  return [...new Set(list)];
};

// A query condition that matches only rows on a real page, for reads of stored
// progress. Rows written before this validation (99999, 1.5, 0) stay in the
// database until scripts/cleanupInvalidPages.js is run; reading them back put
// them into the editors' save, which then failed for good (a 400 when sent
// back, a 409 when left out), and into counts and the review queue. Every
// value the driver stores is a double, so "integer" has to be checked in $expr.
// A function, so each query gets its own objects to cast.
const realPageMatch = () => ({
  pageNumber: { $gte: MIN_PAGE, $lte: MAX_PAGE },
  $expr: { $cond: [{ $isNumber: '$pageNumber' }, { $eq: ['$pageNumber', { $trunc: '$pageNumber' }] }, false] },
});

module.exports = {
  MIN_PAGE, MAX_PAGE, TOTAL_PAGES, PAGE_RULE, realPageMatch, isPageNumber, toPageNumber, requirePage, requirePageList,
};
