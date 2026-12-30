const UserProgress = require('../models/UserProgress');
const { TOTAL_PAGES, realPageMatch } = require('../utils/pageNumbers');
const { isFullPage, totalMemorizedFraction } = require('../utils/segments');

// A person's memorized pages, known whole or in part: one row a page.
const memorizedRows = (userId, fields) =>
  UserProgress.find({ userId, status: 'memorized', ...realPageMatch() }, fields);

// The same rows as the day's plan needs them: the longest without a review first.
const rowsForPlan = (userId) =>
  memorizedRows(userId, { pageNumber: 1, memorizedDate: 1, lastReviewedDate: 1, reviewCount: 1, segments: 1 })
    .sort({ lastReviewedDate: 1, pageNumber: 1 });

// What the stats say about those rows. A page known in part counts by the share of
// its verses, so totalMemorized can be a fraction; a hafiz knows every page whole.
const totalsOf = (rows) => {
  const totalMemorized = totalMemorizedFraction(rows);
  const fullPages = rows.filter(isFullPage).length;
  return {
    totalMemorized,
    fullPages,
    percentage: parseFloat(((totalMemorized / TOTAL_PAGES) * 100).toFixed(1)),
    isHafiz: fullPages === TOTAL_PAGES,
  };
};

const loadTotals = async (userId) => totalsOf(await memorizedRows(userId, { pageNumber: 1, segments: 1 }));

// The write that adds a page the person already knows. `segments` is what the page ends
// up holding ([] for all of it); leave it out to keep what it has. A page with no row
// yet is dated `date`. Callers pass yesterday: the page is then due for review today and
// does not count as one of today's new pages.
const knownPageOp = (userId, pageNumber, { segments, date }) => ({
  updateOne: {
    filter: { userId, pageNumber },
    update: {
      $set: { status: 'memorized', ...(segments && { segments }) },
      $setOnInsert: {
        memorizedDate: date, lastReviewedDate: date, reviewCount: 0,
        ...(!segments && { segments: [] }),
      },
    },
    upsert: true,
  },
});

module.exports = { memorizedRows, rowsForPlan, totalsOf, loadTotals, knownPageOp };
