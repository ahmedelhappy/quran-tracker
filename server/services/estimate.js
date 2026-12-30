// How long the rest of the Quran takes at a given pace.

const { TOTAL_PAGES } = require('../utils/pageNumbers');
const { loadTotals } = require('./progressRows');

const activeDaysPerWeek = (user) => 7 - user.offDays.length;

// Days until `pages` more are memorized, rest days counted in; null when every day
// is a rest day.
const daysToFinish = (user, pages, dailyPages = user.dailyNewPages) => {
  const perDay = dailyPages * (activeDaysPerWeek(user) / 7);
  return perDay > 0 ? Math.ceil(pages / perDay) : null;
};

const twoDecimals = (n) => parseFloat(n.toFixed(2));

const getEstimate = async (user, dailyPages) => {
  // Two decimals keep float noise out, so a finished Quran leaves exactly 0 pages.
  const totalMemorized = twoDecimals((await loadTotals(user._id)).totalMemorized);
  const remainingPages = twoDecimals(TOTAL_PAGES - totalMemorized);
  const days = daysToFinish(user, remainingPages, dailyPages);

  return {
    totalMemorized, remainingPages,
    dailyPages, activeDaysPerWeek: activeDaysPerWeek(user),
    estimatedDays: days,
    estimatedWeeks: days ? Math.round(days / 7) : null,
    estimatedMonths: days ? Math.round(days / 30) : null,
    estimatedYears: days ? parseFloat((days / 365).toFixed(1)) : null,
  };
};

module.exports = { daysToFinish, getEstimate };
