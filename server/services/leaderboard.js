const User = require('../models/User');
const UserProgress = require('../models/UserProgress');
const clock = require('../utils/clock');
const { addDays, startOfDay } = require('../utils/dates');
const leaderboardCache = require('../utils/leaderboardCache');
const { realPageMatch } = require('../utils/pageNumbers');
const { totalMemorizedFraction } = require('../utils/segments');
const { effectiveStreak } = require('../utils/streak');

const SHOWN = 50; // rows; anyone below them still gets their own

// The last 7 UTC days: today and the 6 before it.
const weekStart = () => addDays(startOfDay(clock.now()), -6);

// How many pages each of these people memorized, counted in MongoDB instead of loading every
// progress document into the process (M-22). Whole pages are summed there. Only the pages
// known in part, a handful a person, come back with their segments, because their share
// needs the verse counts of the mushaf.
const pagesByUser = async (userIds, period) => {
  const isPartial = { $gt: [{ $size: { $ifNull: ['$segments', []] } }, 0] };
  const rows = await UserProgress.aggregate([
    {
      $match: {
        userId: { $in: userIds },
        status: 'memorized',
        ...realPageMatch(),
        ...(period === 'week' && { memorizedDate: { $gte: weekStart() } }),
      },
    },
    {
      $group: {
        _id: '$userId',
        fullPages: { $sum: { $cond: [isPartial, 0, 1] } },
        partial: { $push: { $cond: [isPartial, { pageNumber: '$pageNumber', segments: '$segments' }, '$$REMOVE'] } },
      },
    },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.fullPages + totalMemorizedFraction(row.partial)]));
};

// The ranked board for a period: people who opted in and have memorized something in it. The
// rows keep the userId, to find the caller's own; it never leaves this module (publicRow).
const loadBoard = async (period) => {
  const cached = leaderboardCache.get(period);
  if (cached) return cached;

  // Served by the partial index on leaderboardOptIn (see the User model).
  const people = await User.find(
    { leaderboardOptIn: true },
    { displayName: 1, currentStreak: 1, lastActiveDate: 1, offDays: 1 },
  ).lean();
  const pages = people.length ? await pagesByUser(people.map((user) => user._id), period) : new Map();

  const board = people
    .map((user) => ({
      userId: String(user._id),
      displayName: user.displayName || 'Anonymous',
      pages: parseFloat((pages.get(String(user._id)) || 0).toFixed(2)),
      // The streak as it stands today, not the stored number: an account that stopped weeks
      // ago would otherwise keep showing its old one.
      streak: effectiveStreak(user),
    }))
    .filter((row) => row.pages > 0)
    .sort((a, b) => b.pages - a.pages || b.streak - a.streak)
    .map((row, i) => ({ ...row, rank: i + 1 }));

  leaderboardCache.set(period, board);
  return board;
};

// What other people see of a row. The public name is the only identity (see the User model);
// the userId is replaced by whether the row is the caller's own.
const publicRow = ({ userId, ...row }, me) => ({ ...row, isMe: userId === me });

// The board as `userId` sees it, with their own row even when it is below the ones shown
// (null when they have not opted in, or have no pages in this period).
const getBoard = async (userId, period) => {
  const board = await loadBoard(period);
  const me = String(userId);
  const mine = board.find((row) => row.userId === me);
  return {
    period,
    entries: board.slice(0, SHOWN).map((row) => publicRow(row, me)),
    me: mine ? publicRow(mine, me) : null,
    meInTop: Boolean(mine) && mine.rank <= SHOWN,
    totalRanked: board.length,
  };
};

module.exports = { getBoard };
