// What is memorized, seen in different ways: page by page, juz by juz, and as the short
// summary the assistant is given.

const clock = require('../utils/clock');
const { MS_PER_DAY, dayOf } = require('../utils/dates');
const { TOTAL_PAGES } = require('../utils/pageNumbers');
const { isFullPage, pageFraction } = require('../utils/segments');
const { isRestDay, planToday } = require('./dayPlan');
const { memorizedRows, rowsForPlan, totalsOf } = require('./progressRows');

const JUZ_COUNT = 30;
const PAGES_PER_JUZ = 20;

const getAllProgress = async (userId) => {
  const rows = await memorizedRows(userId).sort({ pageNumber: 1 });
  const { totalMemorized, fullPages, percentage } = totalsOf(rows);

  // How many pages were memorized on each day, for the heatmap and the chart.
  const memorizedByDate = {};
  for (const row of rows) {
    const day = dayOf(row.memorizedDate || row.createdAt);
    memorizedByDate[day] = (memorizedByDate[day] || 0) + 1;
  }

  return {
    memorizedPages: rows.map((row) => row.pageNumber),
    totalMemorized,
    fullPages,
    // Each page known in part, with its share AND its exact verses. The editors start from
    // the verses: with only "page 315 has something on it", a save would make it whole.
    partialPages: rows.filter((row) => !isFullPage(row)).map((row) => ({
      pageNumber: row.pageNumber,
      fraction: pageFraction(row.pageNumber, row.segments),
      segments: row.segments.map(({ from, to }) => ({ from, to })),
    })),
    percentage: percentage.toFixed(1),
    memorizedByDate,
  };
};

// Every juz counts 20 pages. The first has the opening page as well, and the last runs to
// the end of the mushaf.
const JUZ_RANGES = Array.from({ length: JUZ_COUNT }, (_, i) => ({
  juzNumber: i + 1,
  startPage: i === 0 ? 1 : i * PAGES_PER_JUZ + 2,
  endPage: i === JUZ_COUNT - 1 ? TOTAL_PAGES : (i + 1) * PAGES_PER_JUZ + 1,
}));

const juzProgress = ({ juzNumber, startPage, endPage }, rows, now) => {
  const inJuz = rows.filter((row) => row.pageNumber >= startPage && row.pageNumber <= endPage);
  const totalPages = endPage - startPage + 1;
  const { totalMemorized, fullPages } = totalsOf(inJuz);
  // The page of this juz left the longest without a review.
  const oldestReview = inJuz
    .map((row) => row.lastReviewedDate)
    .reduce((oldest, date) => (!date || !oldest || date < oldest ? date : oldest), null);
  return {
    juzNumber, startPage, endPage,
    totalPages, memorizedPages: totalMemorized, fullPages,
    percentage: Math.round((totalMemorized / totalPages) * 100),
    isComplete: fullPages === totalPages,
    oldestReviewDaysAgo: oldestReview ? Math.floor((now - oldestReview) / MS_PER_DAY) : null,
  };
};

const getJuzProgress = async (userId) => {
  const rows = await memorizedRows(userId, { pageNumber: 1, lastReviewedDate: 1, segments: 1 }).sort({ pageNumber: 1 });
  const now = clock.now();
  return JUZ_RANGES.map((range) => juzProgress(range, rows, now));
};

// The person's plan and progress for the assistant: counts, and the exact items today
// holds, as the dashboard shows them. It goes to an outside service (Groq), so it has
// nothing that names the person (name, email, id, public name) and no dates of what they
// did (H-05). It writes nothing.
const buildProgressSummary = async (user) => {
  const plan = planToday(user, await rowsForPlan(user._id));
  const isOffDay = isRestDay(user);
  const today = isOffDay
    ? { newItems: [], reviewPages: [], recentReviewPages: [], continuationPage: null }
    : plan;
  const numbers = (rows) => rows.map((row) => row.pageNumber);
  const reviewPageNumbers = numbers(today.reviewPages);
  const recentReviewPageNumbers = numbers(today.recentReviewPages);

  return {
    dailyNewPages: user.dailyNewPages,
    reviewIntensity: user.reviewIntensity,
    language: user.language,
    isOffDay,
    isHafiz: plan.isHafiz,
    pauseNewMemorization: user.pauseNewMemorization,
    currentStreak: user.currentStreak,
    totalMemorized: plan.totalMemorized,
    totalPages: TOTAL_PAGES,
    pagesLeft: TOTAL_PAGES - plan.totalMemorized,
    percentage: plan.percentage,
    newPagesDueToday: today.newItems.length,
    newPageNumbers: numbers(today.newItems),
    newItems: today.newItems,
    reviewsDueToday: reviewPageNumbers.length + recentReviewPageNumbers.length,
    reviewPageNumbers,
    recentReviewPageNumbers,
    continuationPage: today.continuationPage,
  };
};

module.exports = { getAllProgress, getJuzProgress, buildProgressSummary };
