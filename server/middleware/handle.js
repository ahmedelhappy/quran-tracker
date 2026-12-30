const { HttpError } = require('../utils/httpError');
const { serverError, logError } = require('../utils/errorResponse');

// Wraps a route handler, so each one holds only its own work: a thrown HttpError
// becomes its answer, and anything else is logged as "<name> error:" and answered
// by serverError with `failure`, a sentence that gives nothing internal away.
const handle = (name, failure, handler) => async (req, res, next) => {
  try {
    await handler(req, res, next);
  } catch (error) {
    if (error instanceof HttpError) {
      if (error.cause) logError(`${name} error:`, error.cause);
      res.status(error.status).json(error.body);
      return;
    }
    logError(`${name} error:`, error);
    serverError(res, failure, error);
  }
};

module.exports = { handle };
