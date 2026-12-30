// A tiny hand-rolled request validator (no schema library). Its one job is to
// gate the TYPE of each incoming field before it reaches a controller — most
// importantly to reject objects/arrays where a plain string or number is
// expected. That closes the NoSQL-operator injection surface: without it, a body
// like { "email": { "$gt": "" } } would flow straight into User.findOne({ email })
// and match an arbitrary user. It is a type gate only; the controllers keep their
// own range/enum/business checks and run after this passes.

const isString = (v) => typeof v === 'string';
const isNumber = (v) => typeof v === 'number' && Number.isFinite(v);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isArrayOf = (isItem) => (v) => Array.isArray(v) && v.every(isItem);

// The three scalars refuse objects and arrays, so a Mongo operator can never pass as one.
// For arrays and objects only the SHAPE is gated: the controller must still check every
// field of every element.
const CHECKS = {
  string: isString,
  number: (v) => isNumber(v) || (isString(v) && v.trim() !== '' && Number.isFinite(Number(v))), // as text too, from a query
  boolean: (v) => typeof v === 'boolean' || v === 'true' || v === 'false',
  numberArray: isArrayOf(isNumber), // offDays, memorizedPages
  stringArray: isArrayOf(isString), // the to-do ids of a reorder
  objectArray: isArrayOf(isPlainObject), // a batch of annotation ops
  object: isPlainObject, // a completion's verse segment
};

// What is wrong with a field, in words, or null.
const problemWith = (field, value, { type, nullable }) => {
  if (value === undefined) return null; // not sent, and routes take partial updates
  if (value === null) return nullable ? null : `${field} must be a ${type}`;
  return CHECKS[type]?.(value) ? null : `${field} must be a valid ${type}`;
};

// Builds a middleware that type-checks one request container (body or query)
// against a field → spec map. A spec is the name of a check above, or { type, nullable }.
// A field that is present must match its type; anything else is answered with a 400.
const validateContainer = (source, schema) => {
  const fields = Object.entries(schema).map(([field, spec]) => [field, isString(spec) ? { type: spec } : spec]);

  return (req, res, next) => {
    const refuse = (message) => res.status(400).json({ success: false, message });
    const data = req[source];
    // express.json() will happily parse a top-level array, number or string.
    if (!isPlainObject(data)) return refuse(`Invalid request ${source}`);

    for (const [field, spec] of fields) {
      const problem = problemWith(field, data[field], spec);
      if (problem) return refuse(problem);

      // A boolean may arrive as the STRING 'true' / 'false', and every controller
      // that then wrote Boolean(value) or `if (value)` read 'false' as true (an
      // API client sending leaderboardOptIn: 'false' was opted IN). Hand the
      // controllers a real boolean instead. Only the body can be rewritten —
      // Express 5 re-parses req.query on every read — so query flags stay strings
      // and their controllers compare against 'true' explicitly.
      if (spec.type === 'boolean' && source === 'body' && data[field] != null) {
        data[field] = data[field] === true || data[field] === 'true';
      }
    }
    next();
  };
};

const validateBody = (schema) => validateContainer('body', schema);
const validateQuery = (schema) => validateContainer('query', schema);

module.exports = { validateBody, validateQuery };
