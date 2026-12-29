// What sign-up, sign-in, a password change and a password reset share.

const jwt = require('jsonwebtoken');
const { EMAIL_MAX_LENGTH, EMAIL_PATTERN, normalizeEmail } = require('../models/User');
const { badRequest } = require('./httpError');
const { newPasswordProblem } = require('./passwordPolicy');

const SESSION_LENGTH = '30d';

// The session token. `iatMs` is when it was issued, to the millisecond: the standard
// `iat` is whole seconds, too coarse to tell a session opened just before a password
// change or reset from one opened just after it (see middleware/auth.js).
const issueToken = (userId) =>
  jwt.sign({ id: userId, iatMs: Date.now() }, process.env.JWT_SECRET, { expiresIn: SESSION_LENGTH });

// The address in its stored form. The length is checked first, so no pattern ever runs on
// a megabyte of text; then the same linear pattern the model enforces. The model keeps
// both rules as the backstop for every other write.
const requireEmail = (raw) => {
  const email = normalizeEmail(raw);
  if (!email || email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email)) {
    throw badRequest('Please provide a valid email', 'INVALID_EMAIL');
  }
  return email;
};

const requireNewPassword = (password) => {
  const problem = newPasswordProblem(password);
  if (problem) throw badRequest(problem.message, problem.code);
  return password;
};

module.exports = { issueToken, requireEmail, requireNewPassword };
