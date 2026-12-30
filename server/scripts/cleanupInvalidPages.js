// One-off cleanup for M-01: before page numbers were validated, UserProgress
// stored rows for pages like 0, -5, 1.5 and 99999. This finds every row whose
// pageNumber is not an integer from 1 to 604 and — only when asked — deletes it.
//
//   node scripts/cleanupInvalidPages.js --uri <mongodb-uri>           # dry run: counts only
//   node scripts/cleanupInvalidPages.js --uri <mongodb-uri> --apply   # deletes those rows
//
// The database is never taken from .env or MONGODB_URI (see scripts/lib/target.js);
// the masked host is printed before anything connects. Take a backup first.

const UserProgress = require('../models/UserProgress');
const { MIN_PAGE, MAX_PAGE } = require('../utils/pageNumbers');
const { runDirectly, targetCommand, withDatabase } = require('./lib/target');

// Matches a row whose pageNumber is missing, not a number, out of range or not
// whole. The $cond keeps $trunc away from non-numbers (it would throw on a string).
const INVALID_PAGE_FILTER = {
  $expr: {
    $cond: [
      { $isNumber: '$pageNumber' },
      {
        $or: [
          { $lt: ['$pageNumber', MIN_PAGE] },
          { $gt: ['$pageNumber', MAX_PAGE] },
          { $ne: ['$pageNumber', { $trunc: '$pageNumber' }] },
        ],
      },
      true,
    ],
  },
};

// The count, how many users are affected, and a few sample values to eyeball.
const findInvalidPages = async () => {
  const [summary] = await UserProgress.aggregate([
    { $match: INVALID_PAGE_FILTER },
    { $group: { _id: null, count: { $sum: 1 }, users: { $addToSet: '$userId' }, samples: { $addToSet: '$pageNumber' } } },
    { $project: { _id: 0, count: 1, userCount: { $size: '$users' }, samples: { $slice: ['$samples', 10] } } },
  ]);
  return summary || { count: 0, userCount: 0, samples: [] };
};

const deleteInvalidPages = async () => (await UserProgress.deleteMany(INVALID_PAGE_FILTER)).deletedCount;

const main = targetCommand({
  usage: 'Usage: node scripts/cleanupInvalidPages.js --uri <mongodb-uri> [--apply]',
  applies: 'invalid rows will be deleted',
  work: ({ uri, apply }, log) => withDatabase(uri, async () => {
    const { count, userCount, samples } = await findInvalidPages();
    log(`UserProgress rows with an invalid pageNumber: ${count} (across ${userCount} user(s))`);
    if (!count) return;
    log(`  sample values: ${samples.map((s) => JSON.stringify(s)).join(', ')}`);
    if (apply) log(`  deleted ${await deleteInvalidPages()} row(s)`);
    else log('Re-run with --apply to delete them.');
  }),
});

runDirectly(module, 'cleanupInvalidPages', main);

module.exports = { INVALID_PAGE_FILTER, findInvalidPages, deleteInvalidPages, main };
