// Streak rules shared by the check-in, the completions (which move the streak) and the
// leaderboard (which only shows it).

const clock = require('./clock');
const { MS_PER_DAY, addDays, startOfDay } = require('./dates');

// Whether a streak last kept on `lastActiveDate` still goes on today: it does when every day
// in between was a rest day.
const isStreakContinued = (lastActiveDate, offDays) => {
  if (!lastActiveDate) return false;
  const last = startOfDay(lastActiveDate);
  const daysSince = Math.round((startOfDay(clock.now()) - last) / MS_PER_DAY);
  for (let day = 1; day < daysSince; day++) {
    if (!offDays.includes(addDays(last, day).getUTCDay())) return false;
  }
  return true;
};

// The streak as it stands today. currentStreak is only rewritten on the user's
// next completion, so an account that stopped weeks ago still stores its old
// number; anyone else looking at it should see 0 once a missed working day has
// broken it.
const effectiveStreak = (user) => (isStreakContinued(user.lastActiveDate, user.offDays || [])
  ? user.currentStreak || 0
  : 0);

module.exports = { isStreakContinued, effectiveStreak };
