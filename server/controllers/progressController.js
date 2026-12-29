const { handle } = require('../middleware/handle');
const clock = require('../utils/clock');
const { badRequest } = require('../utils/httpError');
const { requirePage, requirePageList } = require('../utils/pageNumbers');
const { UNIT_TYPES } = require('../utils/segments');
const { MIN_DAILY_GOAL, MAX_DAILY_GOAL } = require('../utils/settings');
// Every change to what is memorized changes what the leaderboard ranks, so each one
// drops the cached board. Without it a stale rank shows for as long as the cache lives.
const leaderboardCache = require('../utils/leaderboardCache');
const completions = require('../services/completions');
const { getEstimate } = require('../services/estimate');
const memorizedPages = require('../services/memorizedPages');
const { parseSelection, saveOnboarding } = require('../services/onboarding');
const progressStats = require('../services/progressStats');
const streaks = require('../services/streaks');
const { getToday } = require('../services/today');
const { getWeek } = require('../services/weekPlan');

// Which completion a request is about: 'new' (memorized) or 'review'.
const requireType = ({ type }) => {
  if (type !== 'new' && type !== 'review') throw badRequest('type must be "new" or "review"');
  return type;
};

// @desc    Complete onboarding: the memorized pages, the verse ranges of the ones
//          known in part, the daily goal and the plan, in one request
// @route   POST /api/progress/onboarding
// @access  Private
exports.completeOnboarding = handle('Onboarding', 'Error completing onboarding', async (req, res) => {
  const selection = parseSelection(req.body);
  await saveOnboarding(req.user._id, selection);
  leaderboardCache.clear();

  res.status(200).json({
    success: true,
    message: 'Onboarding completed successfully',
    data: { dailyNewPages: selection.dailyGoal, memorizedCount: selection.pages.length },
  });
});

// @desc    Today's tasks: new pages and reviews
// @route   GET /api/progress/today?ignoreOffDay=true
// @access  Private
exports.getTodayTasks = handle('GetTodayTasks', "Error fetching today's tasks", async (req, res) => {
  const data = await getToday(req.user, { ignoreOffDay: req.query.ignoreOffDay === 'true' });
  res.status(200).json({ success: true, data });
});

// @desc    Streak check-in, sent after the dashboard has shown today's plan
// @route   POST /api/progress/checkin  { ignoreOffDay? }
// @access  Private
exports.checkIn = handle('CheckIn', 'Error checking in', async (req, res) => {
  const ticked = await streaks.checkIn(req.user, { ignoreOffDay: req.body.ignoreOffDay === true });
  res.status(200).json({ success: true, data: { ticked, currentStreak: req.user.currentStreak } });
});

// @desc    Mark a page, or the part of one the plan serves, memorized or reviewed
// @route   POST /api/progress/complete
// @access  Private
exports.markPageComplete = handle('MarkPageComplete', 'Error marking page complete', async (req, res) => {
  const pageNumber = requirePage(req.body.pageNumber, 'pageNumber');
  const type = requireType(req.body);
  const now = clock.now();
  if (type === 'new') await completions.completeNew(req.user, pageNumber, req.body, now);
  else await completions.completeReview(req.user, pageNumber, now);
  const newStreak = await streaks.recordCompletion(req.user._id, now);
  leaderboardCache.clear();

  res.status(200).json({
    success: true,
    message: `Page ${pageNumber} marked as ${type === 'new' ? 'memorized' : 'reviewed'}`,
    data: { pageNumber, type, newStreak },
  });
});

// @desc    Undo a completion made today
// @route   POST /api/progress/uncomplete
// @access  Private
exports.unmarkPageComplete = handle('UnmarkPageComplete', 'Error undoing completion', async (req, res) => {
  const pageNumber = requirePage(req.body.pageNumber, 'pageNumber');
  await completions.undo(req.user._id, pageNumber, requireType(req.body));
  const currentStreak = await streaks.recordUndo(req.user._id);
  leaderboardCache.clear();

  res.status(200).json({ success: true, message: `Page ${pageNumber} completion undone`, data: { currentStreak } });
});

// @desc    How long the rest takes, at the person's goal or at ?dailyPages
// @route   GET /api/progress/estimate
// @access  Private
exports.getEstimate = handle('GetEstimate', 'Error calculating estimate', async (req, res) => {
  const dailyPages = parseFloat(req.query.dailyPages) || req.user.dailyNewPages;
  if (dailyPages < MIN_DAILY_GOAL || dailyPages > MAX_DAILY_GOAL) {
    throw badRequest(`dailyPages must be between ${MIN_DAILY_GOAL} and ${MAX_DAILY_GOAL}`);
  }
  res.status(200).json({ success: true, data: await getEstimate(req.user, dailyPages) });
});

// @desc    What the next 6 days hold
// @route   GET /api/progress/week
// @access  Private
exports.getWeekPlan = handle('GetWeekPlan', 'Error fetching week plan', async (req, res) => {
  res.status(200).json({ success: true, data: await getWeek(req.user) });
});

// @desc    Everything memorized, page by page
// @route   GET /api/progress/all
// @access  Private
exports.getAllProgress = handle('GetAllProgress', 'Error fetching progress', async (req, res) => {
  res.status(200).json({ success: true, data: await progressStats.getAllProgress(req.user._id) });
});

// @desc    Progress juz by juz
// @route   GET /api/progress/juz
// @access  Private
exports.getJuzProgress = handle('GetJuzProgress', 'Error fetching Juz progress', async (req, res) => {
  res.status(200).json({ success: true, data: await progressStats.getJuzProgress(req.user._id) });
});

// @desc    Replace the memorized pages. Pages this would remove must be listed in
//          confirmRemoval, or nothing is saved
// @route   PUT /api/progress/memorized  { memorizedPages, confirmRemoval? }
// @access  Private
exports.updateMemorized = handle('UpdateMemorized', 'Error updating memorized pages', async (req, res) => {
  const pages = requirePageList(req.body.memorizedPages, 'memorizedPages');
  const confirmed = requirePageList(req.body.confirmRemoval ?? [], 'confirmRemoval');
  const removed = await memorizedPages.replaceMemorized(req.user._id, pages, confirmed);
  leaderboardCache.clear();

  res.status(200).json({
    success: true, message: 'Memorized pages updated', data: { memorizedCount: pages.length, removed },
  });
});

// @desc    Add and/or remove named whole pages
// @route   PATCH /api/progress/memorized  { add?: [pages], remove?: [pages] }
// @access  Private
exports.changeMemorized = handle('ChangeMemorized', 'Error updating memorized pages', async (req, res) => {
  const add = requirePageList(req.body.add ?? [], 'add');
  const remove = requirePageList(req.body.remove ?? [], 'remove');
  const totals = await memorizedPages.changeMemorized(req.user._id, { add, remove });
  leaderboardCache.clear();

  res.status(200).json({
    success: true, message: 'Memorized pages updated', data: { added: add, removed: remove, ...totals },
  });
});

// @desc    Add or remove a unit: juz, hizb, quarter, surah, page or verse range
// @route   PUT /api/progress/units  { action: 'add' | 'remove', unit, ref }
// @access  Private
exports.updateUnits = handle('UpdateUnits', 'Error updating memorization units', async (req, res) => {
  const { action, unit, ref } = req.body;
  if (action !== 'add' && action !== 'remove') throw badRequest("action must be 'add' or 'remove'");
  if (!UNIT_TYPES.includes(unit)) throw badRequest(`unit must be one of ${UNIT_TYPES.join(', ')}`);
  const data = await memorizedPages.changeUnit(req.user._id, { action, unit, ref });
  leaderboardCache.clear();

  res.status(200).json({
    success: true, message: action === 'add' ? 'Memorization added' : 'Memorization removed', data,
  });
});

// @desc    Reset all progress
// @route   DELETE /api/progress/reset
// @access  Private
exports.resetProgress = handle('ResetProgress', 'Error resetting progress', async (req, res) => {
  await memorizedPages.resetProgress(req.user._id);
  leaderboardCache.clear();
  res.status(200).json({ success: true, message: 'Progress reset successfully' });
});
