// Password reset (H-06): built, tested, and OFF until an email provider is configured.
// utils/passwordReset.js decides, and requireResetEnabled below guards both endpoints.

const User = require('../models/User');
const { handle } = require('../middleware/handle');
const { requireEmail, requireNewPassword } = require('../utils/credentials');
const { badRequest } = require('../utils/httpError');
const { loginThrottle } = require('../utils/loginThrottle');
const mailer = require('../utils/mailer');
const {
  RESET_TOKEN_PATTERN, RESET_TOKEN_TTL_MS, RESET_TOKEN_TTL_MINUTES,
  hashResetToken, newResetToken, passwordResetConfig, resetLink,
} = require('../utils/passwordReset');

// @desc    What the client needs to know before sign-in: today only whether
//          "Forgot password?" should be offered
// @route   GET /api/auth/config
// @access  Public
exports.authConfig = (req, res) => {
  // Cacheable for a few minutes: it changes only with a redeploy.
  res.set('Cache-Control', 'public, max-age=300');
  res.status(200).json({ success: true, data: { passwordReset: passwordResetConfig().enabled } });
};

// Both reset endpoints answer as if they did not exist while reset is off, before any
// limiter counts the request or the body is looked at.
exports.requireResetEnabled = (req, res, next) => {
  if (passwordResetConfig().enabled) return next();
  return res.status(404).json({ success: false, code: 'RESET_DISABLED', message: 'Password reset is not available' });
};

// Delivery runs after the reply, so a slow (or failing) transport cannot show up in the
// response time or status of a real address. A failure is logged without the token, the
// link or the address: the account id and the transport are enough to follow it up, and
// the person can ask again.
const sendResetEmail = (user, token) => {
  const { origin, transport } = passwordResetConfig();
  setImmediate(() => {
    mailer.sendPasswordReset({
      to: user.email,
      link: resetLink(origin, token),
      language: user.language,
      minutes: RESET_TOKEN_TTL_MINUTES,
    }).catch((error) => console.error(
      `Password reset email failed to send (user ${user._id}, transport ${transport}):`,
      error?.message ?? error,
    ));
  });
};

// @desc    Email a password-reset link
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = handle('ForgotPassword', 'Server error', async (req, res) => {
  // A malformed address is refused for what it is. That depends only on the input, so it
  // says nothing about which accounts exist.
  const email = requireEmail(req.body.email);

  // Nothing in the answer may depend on whether the address has an account: not the body,
  // not the status, not the time it takes. So the same work is done either way. A token is
  // made and hashed, and ONE conditional write is sent, which stores the hash on the
  // account if there is one and matches nothing if there is not; the reply goes out before
  // any email does. A new request overwrites the stored hash, so only the latest link works.
  const { token, hash } = newResetToken();
  const user = await User.findOneAndUpdate(
    { email },
    { $set: { passwordResetTokenHash: hash, passwordResetExpires: new Date(Date.now() + RESET_TOKEN_TTL_MS) } },
    { returnDocument: 'after', projection: { email: 1, language: 1 } },
  );

  res.status(200).json({
    success: true,
    message: 'If an account exists for that address, we have sent it a link to reset the password.',
  });
  if (user) sendResetEmail(user, token);
});

// One answer for a link that is malformed, unknown, used or expired, so the reply never
// says which.
const invalidLink = () =>
  badRequest('This reset link is invalid or has expired. Please ask for a new one.', 'RESET_TOKEN_INVALID');

// @desc    Set a new password with a reset token
// @route   POST /api/auth/reset-password
// @access  Public
exports.resetPassword = handle('ResetPassword', 'Server error', async (req, res) => {
  const { token } = req.body;
  // Malformed ones are refused without a query.
  if (typeof token !== 'string' || !RESET_TOKEN_PATTERN.test(token)) throw invalidLink();
  // The policy next: a password it refuses must not use up the link.
  const password = requireNewPassword(req.body.password);

  // The token is matched by its SHA-256 in an index lookup. No comparison of the secret
  // itself happens in this process, so there is nothing to make constant-time: the database
  // compares hashes, and timing that could at best reveal a prefix of a HASH, which cannot
  // be turned back into a token.
  const hash = hashResetToken(token);
  const pending = () => ({ passwordResetTokenHash: hash, passwordResetExpires: { $gt: new Date() } });

  // A cheap check before bcrypt, so made-up tokens cost one indexed read.
  if (!(await User.exists(pending()))) throw invalidLink();

  // Consuming the token and setting the password are ONE atomic update, conditional on the
  // token still being there and unexpired. Two requests with the same link can both pass
  // the check above, but only one of them matches here; the other finds the token gone and
  // gets the same refusal. passwordChangedAt revokes every session issued before now,
  // exactly as a password change does.
  const user = await User.findOneAndUpdate(
    pending(),
    {
      $set: { password: await User.hashPassword(password), passwordChangedAt: User.passwordChangedStamp() },
      $unset: { passwordResetTokenHash: 1, passwordResetExpires: 1 },
    },
    { returnDocument: 'after', projection: { email: 1 } },
  );
  if (!user) throw invalidLink();

  // The person has just shown they read this address's mail, so a sign-in lock on it
  // (perhaps someone else's guessing) is lifted: they can sign in at once.
  loginThrottle.reset(user.email);

  res.status(200).json({ success: true, message: 'Your password has been reset. Please sign in.' });
});
