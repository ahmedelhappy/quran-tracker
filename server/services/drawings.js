const Annotation = require('../models/Annotation');
const { requireDrawingSize } = require('../utils/annotationRules');
const { isDuplicateKey } = require('../utils/errorResponse');
const { conflict } = require('../utils/httpError');
const { requireRoom } = require('./annotations');

// The refusal carries the drawing as it is now, for the client to merge and save again.
const drawingChanged = async (drawing) =>
  conflict("This page's drawing changed since it was loaded", 'DRAWING_CHANGED', { data: await Annotation.findOne(drawing) });

// Saves a page's drawing. There is one a page, and a save replaces all of its ink; no
// strokes removes it. Answers the drawing as saved, or null.
//
// `base` is what the client's strokes were drawn on: the updatedAt of the drawing it
// loaded, or null when the page had none. A save built on an old or failed read erased
// strokes saved since, or everything (H-02), so when the base no longer matches, nothing is
// written and the answer is a 409. Older clients send none (undefined), and replace the
// drawing whatever it is.
const saveDrawing = async (userId, pageNumber, strokes, base) => {
  const drawing = { userId, pageNumber, kind: 'drawing' };
  const drawingSeen = base ? { ...drawing, updatedAt: base } : drawing;
  const exists = await Annotation.exists(drawing);
  if (base === null && exists) throw await drawingChanged(drawing);

  if (!strokes.length) {
    const removed = await Annotation.findOneAndDelete(drawingSeen);
    if (base && !removed) throw await drawingChanged(drawing);
    return null;
  }

  requireDrawingSize(strokes);
  if (!exists) await requireRoom(userId);

  // "No drawing yet" may only insert. Two first saves of a page at once both pass the check
  // above, and as upserts the second would replace the first one's ink. The unique index
  // (models/Annotation.js) lets exactly one insert through; the other is the same 409.
  if (base === null) {
    try {
      return await Annotation.create({ ...drawing, verseKey: null, strokes });
    } catch (error) {
      if (isDuplicateKey(error)) throw await drawingChanged(drawing);
      throw error;
    }
  }

  // With a base, only that exact drawing is updated: if it has changed in the meantime,
  // nothing matches.
  const saved = base
    ? await Annotation.findOneAndUpdate(drawingSeen, { $set: { strokes } }, { returnDocument: 'after' })
    : await Annotation.findOneAndUpdate(
      drawing,
      { $set: { strokes }, $setOnInsert: { ...drawing, verseKey: null } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  if (!saved) throw await drawingChanged(drawing);
  return saved;
};

module.exports = { saveDrawing };
