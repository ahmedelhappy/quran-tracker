const { handle } = require('../middleware/handle');
const { getBoard } = require('../services/leaderboard');

// @desc    Opt-in leaderboard: pages of the week or of all time, and streaks
// @route   GET /api/leaderboard?period=week|all
// @access  Private
exports.getLeaderboard = handle('GetLeaderboard', 'Error building leaderboard', async (req, res) => {
  const period = req.query.period === 'week' ? 'week' : 'all';
  res.status(200).json({ success: true, data: await getBoard(req.user._id, period) });
});
