// Moves the streak. Each day's first change keeps the streak and date it replaces
// (prevStreak, prevActiveDate), so an undo that leaves the day empty can put them
// back. The rule for when a streak goes on is in utils/streak.js.

const UserProgress = require('../models/UserProgress');
const User = require('../models/User');
const clock = require('../utils/clock');
const { addDays, dayOf, isOnDay, startOfDay } = require('../utils/dates');
const { isStreakContinued } = require('../utils/streak');
const { isRestDay, planToday, dayCompletion } = require('./dayPlan');
const { rowsForPlan } = require('./progressRows');

// A page was completed. The first of the day adds one to the streak, or starts it
// again at 1 after a missed day; the later ones only move the time. Answers the
// streak as it now stands.
const recordCompletion = async (userId, now) => {
  // Read again, not taken from the request: another completion may just have moved it.
  const user = await User.findById(userId);
  if (isOnDay(user.lastActiveDate, dayOf(now))) {
    const currentStreak = user.currentStreak || 1;
    await User.findByIdAndUpdate(userId, { lastActiveDate: now, currentStreak });
    return currentStreak;
  }
  const currentStreak = isStreakContinued(user.lastActiveDate, user.offDays) ? user.currentStreak + 1 : 1;
  await User.findByIdAndUpdate(userId, {
    lastActiveDate: now, currentStreak,
    prevStreak: user.currentStreak, prevActiveDate: user.lastActiveDate,
  });
  return currentStreak;
};

// A completion was undone. If nothing completed today is left, the streak goes back
// to what it was before today: marking a page and undoing it must change nothing, or
// streaks could be farmed. prevStreak and prevActiveDate always come from the same
// moment, so restoring both together keeps them consistent.
const recordUndo = async (userId) => {
  const today = startOfDay(clock.now());
  const isToday = { $gte: today, $lt: addDays(today, 1) };
  const anotherToday = await UserProgress.exists({
    userId, $or: [{ memorizedDate: isToday }, { lastReviewedDate: isToday }],
  });

  const user = await User.findById(userId);
  if (anotherToday || !isOnDay(user.lastActiveDate, dayOf(today))) return user.currentStreak;

  const currentStreak = user.prevStreak ?? 0;
  await User.findByIdAndUpdate(userId, { currentStreak, lastActiveDate: user.prevActiveDate ?? null });
  return currentStreak;
};

// The dashboard was opened. On a rest day, or a day with nothing left to do, that is
// enough to keep the streak: its date moves to today and its count stays, so
// tomorrow's completion continues it. Never for someone with no streak yet, twice in
// a day, or onto a streak already broken. Answers whether it moved.
const checkIn = async (user, { ignoreOffDay }) => {
  const now = clock.now();
  if (!user.lastActiveDate || isOnDay(user.lastActiveDate, dayOf(now))) return false;
  if (!isStreakContinued(user.lastActiveDate, user.offDays)) return false;

  const restsToday = !ignoreOffDay && isRestDay(user, now);
  if (!restsToday && !dayCompletion(planToday(user, await rowsForPlan(user._id), now)).viewOnlyComplete) return false;

  // Only if the date is still the one read: a completion that landed in between has
  // moved it to today and kept its own snapshot, which this must not overwrite.
  const { modifiedCount } = await User.updateOne(
    { _id: user._id, lastActiveDate: user.lastActiveDate },
    { $set: { lastActiveDate: now, prevStreak: user.currentStreak, prevActiveDate: user.lastActiveDate } },
  );
  return modifiedCount === 1;
};

module.exports = { recordCompletion, recordUndo, checkIn };
