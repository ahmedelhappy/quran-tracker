// The rules of the daily plan: how many new pages and reviews a day holds, and
// which ones. Pure: the rows go in, the plan comes out, nothing is read or written.

const clock = require('../utils/clock');
const { MS_PER_DAY, dayOf, isOnDay, startOfDay } = require('../utils/dates');
const { TOTAL_PAGES } = require('../utils/pageNumbers');
const { stepsFrom, walkPosition, coverageOf, nextNewItems } = require('./memorizationOrder');
const { totalsOf } = require('./progressRows');

// In how many days the review cycle passes over everything memorized. A hafiz has a
// number of pages a day instead, "strong" being the whole Quran in a week.
const CYCLE_DAYS = { light: 14, standard: 10, strong: 7 };
const HAFIZ_REVIEWS = { light: 40, standard: 60, strong: Math.ceil(TOTAL_PAGES / 7) };
const MAX_CYCLE_REVIEWS = 40;

const EXTRAS = 3; // how many further items "Want more?" offers

const planStart = (user) => user.planStartDate || user.createdAt;

const isRestDay = (user, date = clock.now()) => user.offDays.includes(date.getUTCDay());

// How many cycle reviews a day holds: the number the person fixed, or one that
// follows their review intensity. It counts pages with ANY progress, since a page
// known in part is still one page to review. isHafiz is passed in for the same
// reason: 604 pages with progress no longer means 604 pages known whole.
const cycleReviewTarget = (user, pagesWithProgress, isHafiz) => {
  if (user.cycleReviewCount != null) return user.cycleReviewCount;
  if (isHafiz) return HAFIZ_REVIEWS[user.reviewIntensity];
  if (pagesWithProgress < 3) return pagesWithProgress;
  return Math.min(Math.ceil(pagesWithProgress / CYCLE_DAYS[user.reviewIntensity]), MAX_CYCLE_REVIEWS);
};

// How many of the newest pages are reviewed every day.
const recentReviewLimit = (user) =>
  user.recentReviewCount ?? Math.max(3, Math.min(Math.ceil(user.dailyNewPages * 3), 6));

// How many new items `date` holds, counted from the day the plan started so that a
// goal like 1.5 gives 2, 1, 2, 1 … It counts calendar days, not times 24 hours: the
// number of a day must not change at the hour the plan was started. A half-page plan
// always gives one: that item is half a page of verses, so two active days make one page.
const newPageTarget = (user, date, isHafiz) => {
  if (isHafiz || user.pauseNewMemorization) return 0;
  const goal = user.dailyNewPages;
  if (goal < 1) return 1;
  const day = (startOfDay(date) - startOfDay(planStart(user))) / MS_PER_DAY;
  return Math.max(0, Math.ceil(goal * (day + 1)) - Math.ceil(goal * day));
};

// The pages reviewed every day: the newest ones memorized since the plan started
// (so not the onboarding pages, dated before it), except today's. The limit takes
// the N newest rather than those of the last few days, so raising the setting
// really brings more pages.
const recentPages = (user, rows, today) => {
  const startDay = dayOf(planStart(user));
  return rows
    .filter((row) => row.memorizedDate && !isOnDay(row.memorizedDate, today) && dayOf(row.memorizedDate) >= startDay)
    .sort((a, b) => b.memorizedDate - a.memorizedDate)
    .slice(0, recentReviewLimit(user));
};

// The pages the review cycle goes through: all but today's new ones and the recent
// ones, so no page is asked for twice. They come in the order of the rows, the
// longest without a review first. That is what moves the cycle on: today's batch is
// the freshest tomorrow and sinks to the end.
//
// With a starting page of the person's own, pages last reviewed on the same day (a
// fresh lap, an onboarding batch) follow the mushaf from that page round to the one
// before it. A page never reviewed counts as the longest without a review.
const cyclePages = (user, rows, recent, today) => {
  const recentNumbers = new Set(recent.map((row) => row.pageNumber));
  const pages = rows.filter((row) => !isOnDay(row.memorizedDate, today) && !recentNumbers.has(row.pageNumber));
  const start = user.cycleReviewStartPage;
  if (!start) return pages;

  const reviewDay = (row) => (row.lastReviewedDate ? startOfDay(row.lastReviewedDate).getTime() : 0);
  return pages.sort((a, b) => reviewDay(a) - reviewDay(b)
    || stepsFrom(start, a.pageNumber) - stepsFrom(start, b.pageNumber));
};

// The page memorized last, offered as extra practice on a day without new pages.
// Among pages of the same date (an onboarding batch) it is the one furthest along
// the walk, which is the one the person reached last.
const lastMemorizedPage = (user, rows, today) => {
  const [last] = rows
    .filter((row) => row.memorizedDate && !isOnDay(row.memorizedDate, today))
    .sort((a, b) => b.memorizedDate - a.memorizedDate
      || walkPosition(user, b.pageNumber) - walkPosition(user, a.pageNumber));
  return last?.pageNumber ?? null;
};

// What today holds, from a person's memorized rows (as rowsForPlan orders them). It
// does not look at rest days: the caller decides whether today is one. This is the
// ONE place the day is decided. The dashboard, the streak check-in and the assistant
// all read it, so they cannot disagree on what is next or what is done.
const planToday = (user, rows, now = clock.now()) => {
  const today = dayOf(now);
  const totals = totalsOf(rows);
  const { isHafiz } = totals;

  const targetNewPages = newPageTarget(user, now, isHafiz);
  const newPagesCompletedToday = rows.filter((row) => isOnDay(row.memorizedDate, today)).length;
  const newDue = Math.max(0, targetNewPages - newPagesCompletedToday);
  const newItems = nextNewItems(user, coverageOf(rows), newDue + EXTRAS);

  const dailyReviewTarget = cycleReviewTarget(user, rows.length, isHafiz);
  const recentPool = recentPages(user, rows, today);
  const cyclePool = cyclePages(user, rows, recentPool, today);
  const pending = cyclePool.filter((row) => !isOnDay(row.lastReviewedDate, today));
  const reviewsCompletedToday = cyclePool.length - pending.length;
  const reviewsDue = Math.max(0, dailyReviewTarget - reviewsCompletedToday);

  return {
    ...totals,
    targetNewPages,
    newPagesCompletedToday,
    newItems: newItems.slice(0, newDue),
    extraItems: newItems.slice(newDue),
    dailyReviewTarget,
    reviewsCompletedToday,
    recentPool,
    cyclePool,
    reviewPages: pending.slice(0, reviewsDue),
    extraReviewPages: pending.slice(reviewsDue, reviewsDue + EXTRAS),
    recentReviewPages: recentPool
      .filter((row) => !isOnDay(row.lastReviewedDate, today))
      .sort((a, b) => a.pageNumber - b.pageNumber),
    continuationPage: targetNewPages === 0 && !isHafiz ? lastMemorizedPage(user, rows, today) : null,
  };
};

// Whether the day is done, from planToday's answer. viewOnlyComplete adds a hafiz
// who set the daily reviews to 0: no work at all, which counts as a finished day.
const dayCompletion = (plan) => {
  const newMemorizationComplete = plan.isHafiz || plan.newPagesCompletedToday >= plan.targetNewPages;
  const reviewComplete = plan.reviewsCompletedToday >= plan.dailyReviewTarget || plan.cyclePool.length === 0;
  const todayComplete = plan.totalMemorized > 0 && newMemorizationComplete && reviewComplete;
  const viewOnlyComplete = todayComplete || (plan.isHafiz && plan.dailyReviewTarget === 0);
  return { newMemorizationComplete, reviewComplete, todayComplete, viewOnlyComplete };
};

module.exports = {
  planStart, isRestDay, cycleReviewTarget, recentReviewLimit, newPageTarget, planToday, dayCompletion,
};
