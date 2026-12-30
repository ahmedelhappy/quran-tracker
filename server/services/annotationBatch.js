// Sets the state of many verse annotations in one request. An action on a span (highlight
// six verses, mark them hard) and its undo are ONE request here instead of one a verse, so a
// few of them cannot trip the rate limiter.
//
// Ops go by (pageNumber, verseKey, kind), never by _id: an undo that puts a highlight back
// gives it a new id, and a later redo must still find it. Each one names the STATE its key
// should end up in:
//   { kind: 'highlight', pageNumber, verseKey, value: 'yellow' | … | null }
//   { kind: 'hard',      pageNumber, verseKey | null, value: true | false }
//   { kind: 'note',      pageNumber, verseKey | null, value: 'text' | null }
// The answer gives each key's state before and after, which is what the client's undo keeps.
// Setting a state twice does nothing, so an undo or a redo sent again after a network error
// cannot apply twice.
//
// All or nothing: every op is checked, and the ceiling too, BEFORE anything is written. The
// writes then go out as one ordered bulkWrite. If it fails part-way, the keys it touched are
// put back from copies of their documents taken before it.

const Annotation = require('../models/Annotation');
const { MAX_BATCH_OPS, parseBatchOp } = require('../utils/annotationRules');
const { logError } = require('../utils/errorResponse');
const { HttpError, badRequest } = require('../utils/httpError');
const { requireRoom } = require('./annotations');

const keyOf = ({ pageNumber, verseKey, kind }) => `${pageNumber}|${verseKey ?? ''}|${kind}`;

// The field that holds each kind's value; a hard flag has none, it is there or not.
const VALUE_FIELD = { highlight: 'color', note: 'text' };

const parseBatch = (rawOps) => {
  if (!Array.isArray(rawOps) || !rawOps.length) throw badRequest('ops must be a non-empty array');
  if (rawOps.length > MAX_BATCH_OPS) throw badRequest(`A batch can hold at most ${MAX_BATCH_OPS} changes`);
  const seen = new Set();
  return rawOps.map((raw, i) => {
    const op = parseBatchOp(raw, i);
    if (seen.has(keyOf(op))) throw badRequest(`ops[${i}] repeats a verse already in this batch`);
    seen.add(keyOf(op));
    return op;
  });
};

// The documents each key has now, oldest first, from one indexed read.
const loadByKey = async (userId, ops) => {
  const docs = await Annotation.find({
    userId,
    pageNumber: { $in: [...new Set(ops.map((op) => op.pageNumber))] },
    kind: { $in: [...new Set(ops.map((op) => op.kind))] },
  }).sort({ createdAt: 1, _id: 1 }).lean();
  return Map.groupBy(docs, keyOf);
};

// The reader keeps one highlight and one note a verse. If the API was used to stack several,
// the oldest is the one it shows, so that one is "the" state.
const stateOf = (kind, docs) => (kind === 'hard' ? docs.length > 0 : docs[0]?.[VALUE_FIELD[kind]] ?? null);

// The write that brings a key to the state its op asks for, or null when it is there already,
// and how many documents that adds or takes away.
const changeFor = (userId, { kind, pageNumber, verseKey, value }, docs) => {
  const all = { _id: { $in: docs.map((doc) => doc._id) }, userId };
  if (value === null || value === false) {
    return docs.length ? { write: { deleteMany: { filter: all } }, added: -docs.length } : null;
  }
  const field = VALUE_FIELD[kind];
  if (!docs.length) {
    const document = { userId, pageNumber, verseKey, kind, ...(field && { [field]: value }) };
    return { write: { insertOne: { document } }, added: 1 };
  }
  // A new colour goes to every highlight on the verse, and word spans keep their words.
  if (kind === 'highlight' && docs.some((doc) => doc.color !== value)) {
    return { write: { updateMany: { filter: all, update: { $set: { color: value } } } }, added: 0 };
  }
  if (kind === 'note' && docs[0].text !== value) {
    return { write: { updateOne: { filter: { _id: docs[0]._id, userId }, update: { $set: { text: value } } } }, added: 0 };
  }
  return null;
};

// Puts every touched key back exactly as it was. These are raw driver calls, so the documents
// keep their _id, createdAt and updatedAt.
const restore = async (userId, ops, docs) => {
  await Annotation.collection.deleteMany({
    userId,
    $or: ops.map(({ pageNumber, verseKey, kind }) => ({ pageNumber, verseKey, kind })),
  });
  if (docs.length) await Annotation.collection.insertMany(docs);
};

const applyBatch = async (userId, rawOps) => {
  const ops = parseBatch(rawOps);
  const docsByKey = await loadByKey(userId, ops);
  const docsOf = (op) => docsByKey.get(keyOf(op)) ?? [];

  const results = ops.map((op) => {
    const { kind, pageNumber, verseKey, value } = op;
    return { kind, pageNumber, verseKey, before: stateOf(kind, docsOf(op)), after: value };
  });
  const changes = ops.map((op) => ({ op, ...changeFor(userId, op, docsOf(op)) })).filter(({ write }) => write);
  if (!changes.length) return results;

  const growth = changes.reduce((sum, { added }) => sum + added, 0);
  if (growth > 0) await requireRoom(userId, growth);

  try {
    await Annotation.bulkWrite(changes.map(({ write }) => write), { ordered: true });
  } catch (writeError) {
    const touched = changes.map(({ op }) => op);
    try {
      await restore(userId, touched, touched.flatMap(docsOf));
    } catch (restoreError) {
      // The data may now be half written, which is entirely our fault: answer a plain 500, never
      // the 400 or 409 that serverError could read out of the first error.
      logError('BatchAnnotations write failed:', writeError);
      logError('BatchAnnotations rollback failed:', restoreError);
      throw new HttpError(500, 'Error saving annotations');
    }
    throw writeError;
  }
  return results;
};

module.exports = { applyBatch };
