// The dashboard's answer to "what is there to do today?". Reading it writes nothing
// (L-10): keeping the streak alive on a day without work is the check-in's job.

const { dayOf } = require('../utils/dates');
const { TOTAL_PAGES } = require('../utils/pageNumbers');
const { loadTotals, rowsForPlan } = require('./progressRows');
const { planStart, isRestDay, planToday, dayCompletion } = require('./dayPlan');
const { pageCards } = require('./pageInfo');
const { daysToFinish } = require('./estimate');

// The part of the stats that is the same on every kind of day.
const settingsStats = (user) => ({
  totalPages: TOTAL_PAGES,
  currentStreak: user.currentStreak,
  dailyNewPages: user.dailyNewPages,
  reviewIntensity: user.reviewIntensity,
  recentReviewCount: user.recentReviewCount ?? null,
  cycleReviewCount: user.cycleReviewCount ?? null,
});

const restDay = async (user) => {
  const totals = await loadTotals(user._id);
  return {
    isOffDay: true,
    isHafiz: totals.isHafiz,
    newPages: [], reviewPages: [], extraNewPages: [], extraReviewPages: [],
    recentReviewPages: [], continuationPage: null,
    stats: {
      ...totals,
      ...settingsStats(user),
      newPagesCompletedToday: 0, reviewsCompletedToday: 0,
      targetNewPages: 0, dailyReviewTarget: 0,
      newMemorizationComplete: true, reviewComplete: true, todayComplete: true,
    },
  };
};

// True once for someone who paused new pages during onboarding: every page they
// knew has been reviewed since the plan started, so they can start on new ones.
const isFirstCycleComplete = (user, plan) => {
  const startDay = dayOf(planStart(user));
  return user.pausedFromOnboarding
    && plan.totalMemorized > 0
    && plan.cyclePool.every((row) => row.lastReviewedDate && dayOf(row.lastReviewedDate) >= startDay);
};

const workingDay = async (user) => {
  const plan = planToday(user, await rowsForPlan(user._id));
  const { newItems, extraItems, reviewPages, extraReviewPages, recentReviewPages, continuationPage } = plan;

  const { newCard, reviewCard } = await pageCards([
    ...[newItems, extraItems, reviewPages, extraReviewPages, recentReviewPages].flat().map((p) => p.pageNumber),
    continuationPage,
  ].filter(Boolean));

  // How many reviews the day STARTED with, whatever is done already, so the
  // dashboard shows the day's load as a steady number instead of a countdown.
  const cycleReviewTarget = Math.min(plan.dailyReviewTarget, plan.cyclePool.length);
  const recentReviewTarget = plan.recentPool.length;
  const { newMemorizationComplete, reviewComplete, todayComplete } = dayCompletion(plan);

  return {
    isOffDay: false,
    isHafiz: plan.isHafiz,
    firstCycleComplete: isFirstCycleComplete(user, plan),
    newPages: newItems.map(newCard),
    extraNewPages: extraItems.map(newCard),
    reviewPages: reviewPages.map(reviewCard),
    extraReviewPages: extraReviewPages.map(reviewCard),
    recentReviewPages: recentReviewPages.map(reviewCard),
    continuationPage: continuationPage && newCard({ pageNumber: continuationPage }),
    stats: {
      totalMemorized: plan.totalMemorized,
      fullPages: plan.fullPages,
      percentage: plan.percentage,
      isHafiz: plan.isHafiz,
      ...settingsStats(user),
      newPagesCompletedToday: plan.newPagesCompletedToday,
      reviewsCompletedToday: plan.reviewsCompletedToday,
      targetNewPages: plan.targetNewPages,
      dailyReviewTarget: plan.dailyReviewTarget,
      cycleReviewTarget, recentReviewTarget,
      dailyReviewTotal: cycleReviewTarget + recentReviewTarget,
      newMemorizationComplete, reviewComplete, todayComplete,
      estimatedDays: plan.isHafiz ? 0 : daysToFinish(user, TOTAL_PAGES - plan.totalMemorized) ?? 0,
    },
  };
};

const getToday = (user, { ignoreOffDay }) => (!ignoreOffDay && isRestDay(user) ? restDay(user) : workingDay(user));

module.exports = { getToday };
