const User = require('../models/User');
const { handle } = require('../middleware/handle');
const { accountView } = require('../services/accountView');
const { issueToken, requireEmail, requireNewPassword } = require('../utils/credentials');
const { EMAIL_MAX_LENGTH, normalizeEmail } = require('../utils/email');
const { HttpError, badRequest, conflict } = require('../utils/httpError');
const { loginThrottle } = require('../utils/loginThrottle');

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
exports.register = handle('Register', 'Server error during registration', async (req, res) => {
  const email = requireEmail(req.body.email);
  const password = requireNewPassword(req.body.password);

  // A conflict, not a malformed request, and the same 409 the duplicate-key error gives if
  // two sign-ups race past this check.
  if (await User.exists({ email })) throw conflict('User already exists with this email', 'EMAIL_TAKEN');
  const user = await User.create({ name: req.body.name, email, password });

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      onboardingComplete: user.onboardingComplete,
      language: user.language,
      token: issueToken(user._id),
    },
  });
});

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = handle('Login', 'Server error during login', async (req, res) => {
  const { password } = req.body;
  const email = normalizeEmail(req.body.email);

  // An over-long address cannot belong to any account, so it is refused here rather than
  // carried into a query.
  if (!email || !password || email.length > EMAIL_MAX_LENGTH) {
    throw badRequest('Please provide email and password', 'CREDENTIALS_REQUIRED');
  }

  // Too many recent failures for this address: refuse before looking the account up or
  // checking the password, with the same answer whether or not the account exists (see
  // utils/loginThrottle.js).
  const waitMs = loginThrottle.lockedFor(email);
  if (waitMs > 0) {
    res.set('Retry-After', String(Math.ceil(waitMs / 1000)));
    throw new HttpError(429, 'Too many failed sign-in attempts. Please wait a few minutes and try again.', { code: 'LOGIN_LOCKED' });
  }

  // Count this attempt as a failure NOW, in the same tick as the check above, and take it
  // back below if the password turns out right. Recorded after the lookup and bcrypt
  // instead, a burst of concurrent guesses (spread over many IPs) would all pass the check
  // before the first failure landed, and every one of them would be tested. A request that
  // errors part-way stays counted.
  loginThrottle.recordFailure(email);

  // An unknown email counts as a failure too, so the lock-out behaves the same for
  // addresses that have no account.
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    throw new HttpError(401, 'Invalid email or password', { code: 'INVALID_CREDENTIALS' });
  }
  loginThrottle.reset(email);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { ...accountView(user), token: issueToken(user._id) },
  });
});
