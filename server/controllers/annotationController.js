const { handle } = require('../middleware/handle');
const { applyBatch } = require('../services/annotationBatch');
const annotations = require('../services/annotations');
const { saveDrawing } = require('../services/drawings');
const { KINDS, parseAnnotation, parseStrokes, requireOneOf } = require('../utils/annotationRules');
const { badRequest } = require('../utils/httpError');
const { ownDocument } = require('../utils/ownDocument');
const { MAX_PAGE, requirePage, toPageNumber } = require('../utils/pageNumbers');

// GET /api/annotations?page=N     → every annotation on that page
// GET /api/annotations?kind=hard  → every annotation of a kind, with its page's surahs
exports.getAnnotations = handle('GetAnnotations', 'Error fetching annotations', async (req, res) => {
  const { page, kind } = req.query;
  if (page === undefined && kind === undefined) throw badRequest('Provide a page or kind query parameter');
  const data = page !== undefined
    ? await annotations.listOnPage(req.user._id, requirePage(page, 'page'))
    : await annotations.listOfKind(req.user._id, requireOneOf(kind, KINDS, 'kind'));
  res.status(200).json({ success: true, data });
});

// GET /api/annotations/verses?from=P&to=Q → the highlights, notes and flags on those pages
exports.getVerseAnnotations = handle('GetVerseAnnotations', 'Error fetching annotations', async (req, res) => {
  const from = toPageNumber(req.query.from);
  const to = toPageNumber(req.query.to);
  if (!from || !to || from > to) throw badRequest(`from/to must be page numbers with 1 <= from <= to <= ${MAX_PAGE}`);
  res.status(200).json({ success: true, data: await annotations.listOnVerses(req.user._id, from, to) });
});

// GET /api/annotations/summary → counts by page and kind, and the start of each first note
exports.getSummary = handle('GetAnnotationSummary', 'Error fetching annotation summary', async (req, res) => {
  res.status(200).json({ success: true, data: await annotations.summarize(req.user._id) });
});

// POST /api/annotations
exports.createAnnotation = handle('CreateAnnotation', 'Error creating annotation', async (req, res) => {
  const annotation = await annotations.create(req.user._id, parseAnnotation(req.body));
  res.status(201).json({ success: true, data: annotation });
});

// PUT /api/annotations/:id → a note's text, a highlight's colour, or a text note's place too
exports.updateAnnotation = handle('UpdateAnnotation', 'Error updating annotation', async (req, res) => {
  const annotation = await annotations.edit(ownDocument(req, annotations.annotationNotFound), req.body);
  res.status(200).json({ success: true, data: annotation });
});

// DELETE /api/annotations/:id
exports.deleteAnnotation = handle('DeleteAnnotation', 'Error removing annotation', async (req, res) => {
  await annotations.remove(ownDocument(req, annotations.annotationNotFound));
  res.status(200).json({ success: true, message: 'Annotation removed' });
});

// The drawing a save was built on: when it was last saved, null for "none yet", or undefined
// when the client does not say.
const parseBase = ({ baseUpdatedAt }) => {
  if (baseUpdatedAt == null) return baseUpdatedAt;
  const date = new Date(baseUpdatedAt);
  if (Number.isNaN(date.getTime())) throw badRequest('baseUpdatedAt must be an ISO date string or null');
  return date;
};

// PUT /api/annotations/drawing { pageNumber, strokes, baseUpdatedAt? }
exports.upsertDrawing = handle('UpsertDrawing', 'Error saving drawing', async (req, res) => {
  const pageNumber = requirePage(req.body.pageNumber, 'pageNumber');
  const strokes = parseStrokes(req.body.strokes);
  const drawing = await saveDrawing(req.user._id, pageNumber, strokes, parseBase(req.body));
  res.status(200).json({ success: true, data: drawing });
});

// POST /api/annotations/batch { ops: [...] }
exports.batchAnnotations = handle('BatchAnnotations', 'Error saving annotations', async (req, res) => {
  const results = await applyBatch(req.user._id, req.body.ops);
  res.status(200).json({ success: true, data: { results } });
});
