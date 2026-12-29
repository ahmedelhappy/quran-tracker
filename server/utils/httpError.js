// A request that cannot be done as asked. Thrown from anywhere below a route
// handler; middleware/handle.js turns it into the answer. Extra fields (data,
// conflict …) go into the body beside the message.
//
// `cause` is for the rare refusal that comes from a fault of ours (a save that
// failed part-way): it is logged, and never sent.
class HttpError extends Error {
  constructor(status, message, { code, cause, ...fields } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'HttpError';
    this.status = status;
    this.body = { success: false, code, message, ...fields };
  }
}

const badRequest = (message, code) => new HttpError(400, message, { code });
const notFound = (message, code) => new HttpError(404, message, { code });
const conflict = (message, code, fields) => new HttpError(409, message, { code, ...fields });

module.exports = { HttpError, badRequest, notFound, conflict };
