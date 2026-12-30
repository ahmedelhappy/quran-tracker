const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { HttpError } = require('../utils/httpError');

// What jwt.verify throws for a bad, expired or not-yet-valid token.
const JWT_ERRORS = new Set(['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError']);

const refused = (message, code = 'NOT_AUTHORIZED') => new HttpError(401, message, { code });

const bearerToken = ({ headers }) =>
  (headers.authorization?.startsWith('Bearer') ? headers.authorization.split(' ')[1] : undefined);

// Whether a session was opened before the person last changed (or reset) their password, so
// either one ends every session from before it. Tokens carry their issue time to the
// millisecond (`iatMs`), compared exactly: a session opened a moment before the change is
// refused, and the one handed out right after it is not. Tokens from before `iatMs` existed
// only have the whole-second `iat`; for them the change's own second is given the benefit of
// the doubt until they expire (30 days). A token with neither carries no proof that it is
// newer than the change, so it is refused: the test is "not provably newer", because
// `undefined < n` is false and would let it through.
const isFromBeforePasswordChange = ({ iatMs, iat }, { passwordChangedAt }) => {
  if (!passwordChangedAt) return false;
  const changedAt = passwordChangedAt.getTime();
  return Number.isFinite(iatMs) ? iatMs < changedAt : !(iat >= Math.floor(changedAt / 1000));
};

const signedInUser = async (req) => {
  const token = bearerToken(req);
  if (!token) throw refused('Not authorized, no token provided');

  const session = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(session.id);
  if (!user) throw refused('User not found');
  if (isFromBeforePasswordChange(session, user)) throw refused('Session expired, please log in again', 'SESSION_EXPIRED');
  return user;
};

// Puts the signed-in person on req.user, or refuses the request.
const protect = async (req, res, next) => {
  try {
    req.user = await signedInUser(req);
  } catch (error) {
    if (error instanceof HttpError) return res.status(error.status).json(error.body);
    if (JWT_ERRORS.has(error.name)) {
      return res.status(401).json(refused('Not authorized, token invalid').body);
    }
    // Only a token that fails verification is the caller's problem. Anything else (the database
    // unreachable, a query timing out) says nothing about the token, and answering 401 for it
    // made every client drop its session during an outage (the client keeps the session on
    // anything but a 401, M-03).
    console.error('Auth middleware error (session not checked):', req.method, req.originalUrl, error);
    return res.status(503).json({
      success: false,
      code: 'AUTH_UNAVAILABLE',
      message: 'Could not check your session right now, please try again',
    });
  }
  return next();
};

module.exports = { protect };
