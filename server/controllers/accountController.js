const User = require('../models/User');
const UserProgress = require('../models/UserProgress');
const { handle } = require('../middleware/handle');
const { accountView } = require('../services/accountView');
const chatBudget = require('../utils/chatBudget');
const { issueToken, requireNewPassword } = require('../utils/credentials');
const { badRequest, notFound } = require('../utils/httpError');
const leaderboardCache = require('../utils/leaderboardCache');
const { loginThrottle } = require('../utils/loginThrottle');
const { parseProfile } = require('../utils/settings');
const { deleteUserData } = require('../utils/userData');

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = handle('GetMe', 'Server error', async (req, res) => {
  const { lastActiveDate, createdAt } = req.user;
  res.status(200).json({ success: true, data: { ...accountView(req.user), lastActiveDate, createdAt } });
});

// @desc    Update user profile and settings (only the fields that are sent)
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = handle('UpdateProfile', 'Error updating profile', async (req, res) => {
  const userId = req.user._id;
  const update = parseProfile(req.body);

  // Joining the leaderboard takes a public name: one sent now, or the one already saved.
  const publicName = update.displayName === undefined ? req.user.displayName : update.displayName;
  if (update.leaderboardOptIn && !publicName) {
    throw badRequest('A display name is required to join the leaderboard', 'DISPLAY_NAME_REQUIRED');
  }

  const user = await User.findByIdAndUpdate(userId, { $set: update }, { returnDocument: 'after', runValidators: true });
  if (!user) throw notFound('User not found');

  // A NEW starting page for the review cycle starts a clean lap from it: with every review
  // date cleared, the cycle covers each page in order instead of skipping the ones that
  // happen to have been reviewed lately.
  if (update.cycleReviewStartPage && update.cycleReviewStartPage !== req.user.cycleReviewStartPage) {
    await UserProgress.updateMany({ userId, status: 'memorized' }, { $set: { lastReviewedDate: null } });
  }

  // Without this the board would show the change only when its cache expires.
  if (update.leaderboardOptIn !== undefined || update.displayName !== undefined) leaderboardCache.clear();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { ...accountView(user), createdAt: user.createdAt },
  });
});

// @desc    Change current user password
// @route   PUT /api/auth/password
// @access  Private
exports.changePassword = handle('ChangePassword', 'Error changing password', async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    throw badRequest('Both current and new password are required', 'PASSWORD_FIELDS_REQUIRED');
  }
  // Only the NEW password meets the current rules; the current one is whatever the account
  // was created with, possibly under the old 6-character minimum.
  requireNewPassword(newPassword);
  if (newPassword === currentPassword) {
    throw badRequest('New password must be different from current password', 'PASSWORD_UNCHANGED');
  }

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(currentPassword))) throw badRequest('Current password is incorrect', 'WRONG_PASSWORD');
  user.password = newPassword;
  await user.save();

  // The save stamped passwordChangedAt, which revokes every token issued before it,
  // including the one this request came in with. Hand back a fresh one so THIS session
  // carries on; every other device has to sign in again.
  res.status(200).json({
    success: true,
    message: 'Password changed successfully',
    data: { token: issueToken(user._id) },
  });
});

// @desc    Delete current user account and all associated data
// @route   DELETE /api/auth/account
// @access  Private
exports.deleteAccount = handle('DeleteAccount', 'Error deleting account', async (req, res) => {
  const { _id: userId, email } = req.user;

  // Every collection keyed by userId, then the account itself: the app promises "your
  // account and all associated data" (H-01).
  await deleteUserData(userId);

  // The account may have been on the leaderboard: without this its name and rank would
  // stay in the cache for up to five minutes.
  leaderboardCache.clear();
  // The small in-memory state still keyed to this account goes too.
  chatBudget.forget(userId);
  loginThrottle.reset(email);

  res.status(200).json({ success: true, message: 'Account deleted successfully' });
});
