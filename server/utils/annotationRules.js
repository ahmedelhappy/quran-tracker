// What an annotation may hold, by kind, and the checks a request goes through. Each check
// answers the value to store, or refuses the request with a 400.

const { badRequest } = require('./httpError');
const { requirePage, isPageNumber, PAGE_RULE } = require('./pageNumbers');
const { PAGE_BY_NUMBER } = require('./segments');

const KINDS = ['highlight', 'note', 'hard', 'drawing', 'text'];
const VERSE_KINDS = ['highlight', 'hard', 'note']; // the ones that sit on a verse
const DRAW_TOOLS = ['pen', 'highlighter'];
const COLORS = ['yellow', 'green', 'blue', 'pink'];
const INK_COLORS = [...COLORS, 'ink']; // pens and free text come in dark ink as well

const MAX_NOTE_LENGTH = 2000;
const MAX_TEXT_LENGTH = 300;
const MAX_BATCH_OPS = 300;

// Bounds on a drawing, so checking one takes a bounded time and a page stays small.
const MAX_STROKES = 4000;
const MAX_POINTS_PER_STROKE = 8000;
const MAX_STROKE_WIDTH = 100;
const MAX_DRAWING_BYTES = 64 * 1024;

// Drawings and free text are placed in the page's own fixed space, the one its 15 lines are
// laid out in, never in screen pixels. The space reaches past the 524×800 text box into the
// margins, so people can write beside the text. The margins are those of the client's overlay
// (client/src/utils/inkShapes.js): keep the two in step.
const TEXT_BOX = { width: 524, height: 800 };
const MARGIN = { x: 52, y: 34 };

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const oneDecimal = (value) => Math.round(value * 10) / 10;

const requirePoint = (rawX, rawY, message) => {
  const [x, y] = [Number(rawX), Number(rawY)];
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw badRequest(message);
  return {
    x: oneDecimal(clamp(x, -MARGIN.x, TEXT_BOX.width + MARGIN.x)),
    y: oneDecimal(clamp(y, -MARGIN.y, TEXT_BOX.height + MARGIN.y)),
  };
};

const requireOneOf = (value, options, field) => {
  if (!options.includes(value)) throw badRequest(`${field} must be one of ${options.join(', ')}`);
  return value;
};

const requireText = (raw, { what, max }) => {
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (!text) throw badRequest(`A ${what.toLowerCase()} must have text`);
  if (text.length > max) throw badRequest(`${what} cannot exceed ${max} characters`, 'NOTE_TOO_LONG');
  return text;
};
const noteText = (raw) => requireText(raw, { what: 'Note', max: MAX_NOTE_LENGTH });
const freeText = (raw) => requireText(raw, { what: 'Text note', max: MAX_TEXT_LENGTH });

// A verse an annotation can sit on: a "surah:ayah" key of a verse really on that page.
const requireVerseOn = (pageNumber, verseKey, field = 'verseKey') => {
  if (typeof verseKey !== 'string' || !/^\d+:\d+$/.test(verseKey)) {
    throw badRequest(`${field} must be a "surah:ayah" string`);
  }
  if (!PAGE_BY_NUMBER.get(pageNumber).verseKeys.includes(verseKey)) {
    throw badRequest(`${field} ${verseKey} is not on page ${pageNumber}`);
  }
  return verseKey;
};

// The words of the verse a highlight covers, when it does not cover all of it.
const parseWordSpan = ({ wordFrom, wordTo }) => {
  if (wordFrom == null && wordTo == null) return {};
  if (wordFrom == null || wordTo == null) throw badRequest('wordFrom and wordTo must be provided together');
  const [from, to] = [Number(wordFrom), Number(wordTo)];
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || from > to) {
    throw badRequest('wordFrom/wordTo must be positive integers with wordFrom <= wordTo');
  }
  return { wordFrom: from, wordTo: to };
};

// What each kind stores beside its page and verse. A hard flag is only that: a flag.
const FIELDS = {
  highlight: (body, verseKey) => {
    if (!verseKey) throw badRequest('A highlight must target a verse (verseKey)');
    return { color: requireOneOf(body.color, COLORS, 'color'), ...parseWordSpan(body) };
  },
  note: (body) => ({ text: noteText(body.text) }),
  text: (body) => ({
    verseKey: null, // it floats at a point of the page, whatever verse is there
    text: freeText(body.text),
    color: requireOneOf(body.color, INK_COLORS, 'color'),
    ...requirePoint(body.x, body.y, 'x and y must be numbers'),
  }),
};

// A new annotation, from a request. Without a verseKey it is about the whole page.
const parseAnnotation = (body) => {
  const kind = requireOneOf(body.kind, KINDS, 'kind');
  const pageNumber = requirePage(body.pageNumber, 'pageNumber');
  const verseKey = body.verseKey == null || body.verseKey === '' ? null : requireVerseOn(pageNumber, body.verseKey);
  return { pageNumber, verseKey, kind, ...FIELDS[kind]?.(body, verseKey) };
};

// What can be changed on each kind. Everything on a text note is optional: it can be
// reworded, recoloured or moved.
const EDITS = {
  note: (body) => {
    if (body.text === undefined) throw badRequest('A note update must include text');
    return { text: noteText(body.text) };
  },
  highlight: (body) => ({ color: requireOneOf(body.color, COLORS, 'color') }),
  text: (body) => ({
    ...(body.text !== undefined && { text: freeText(body.text) }),
    ...(body.color !== undefined && { color: requireOneOf(body.color, INK_COLORS, 'color') }),
    ...((body.x !== undefined || body.y !== undefined) && requirePoint(body.x, body.y, 'x and y must be numbers')),
  }),
};

const parseEdit = (kind, body) => {
  if (!EDITS[kind]) throw badRequest('A hard flag has nothing to edit');
  return EDITS[kind](body);
};

const parseStroke = (stroke) => {
  if (!stroke || typeof stroke !== 'object' || Array.isArray(stroke)) throw badRequest('each stroke must be an object');
  const tool = requireOneOf(stroke.tool, DRAW_TOOLS, 'stroke.tool');
  const color = requireOneOf(stroke.color, INK_COLORS, 'stroke.color');
  const width = Number(stroke.width);
  if (!(width > 0 && width <= MAX_STROKE_WIDTH)) {
    throw badRequest(`stroke.width must be a number between 0 and ${MAX_STROKE_WIDTH}`);
  }
  if (!Array.isArray(stroke.points) || !stroke.points.length || stroke.points.length > MAX_POINTS_PER_STROKE) {
    throw badRequest('stroke.points must be a non-empty array');
  }
  const points = stroke.points.map((point) => {
    if (!Array.isArray(point) || point.length !== 2) throw badRequest('each point must be a [x, y] pair');
    const { x, y } = requirePoint(point[0], point[1], 'point coordinates must be numbers');
    return [x, y];
  });
  return { tool, color, width: oneDecimal(width), points };
};

// A drawing's strokes. The type gate cannot see into the nested point arrays, so all of the
// checking happens here. Points come out rounded to one decimal, which keeps a page small.
const parseStrokes = (strokes) => {
  if (!Array.isArray(strokes)) throw badRequest('strokes must be an array');
  if (strokes.length > MAX_STROKES) throw badRequest(`too many strokes (max ${MAX_STROKES})`);
  return strokes.map(parseStroke);
};

const requireDrawingSize = (strokes) => {
  const bytes = Buffer.byteLength(JSON.stringify(strokes), 'utf8');
  if (bytes > MAX_DRAWING_BYTES) {
    throw badRequest(
      `This page's drawing is too large (${Math.round(bytes / 1024)}KB, max ${MAX_DRAWING_BYTES / 1024}KB). Erase some strokes.`,
      'DRAWING_TOO_LARGE',
    );
  }
};

// The state a batch op asks for: a colour, a note's text, or whether the flag is set. Null
// means "no highlight" or "no note".
const BATCH_VALUES = {
  highlight: (value, at, verseKey) => {
    if (!verseKey) throw badRequest(`${at}: a highlight must target a verse (verseKey)`);
    if (value !== null && !COLORS.includes(value)) {
      throw badRequest(`${at}.value must be one of ${COLORS.join(', ')} or null`);
    }
    return value;
  },
  hard: (value, at) => {
    if (typeof value !== 'boolean') throw badRequest(`${at}.value must be true or false`);
    return value;
  },
  note: (value, at) => {
    if (value === null) return null;
    if (typeof value !== 'string') throw badRequest(`${at}.value must be the note text or null`);
    if (!value.trim()) throw badRequest(`${at}: a note must have text (send null to remove it)`);
    return noteText(value);
  },
};

// One op of a batch. The type gate only sees that `ops` is an array of objects, so every
// field is checked here, and strictly: an operator object ({ $gt: '' }) is not a value.
const parseBatchOp = ({ kind, pageNumber, verseKey: rawVerseKey, value }, i) => {
  const at = `ops[${i}]`;
  requireOneOf(kind, VERSE_KINDS, `${at}.kind`);
  if (!isPageNumber(pageNumber)) throw badRequest(`${at}.pageNumber ${PAGE_RULE}`);
  const verseKey = rawVerseKey == null ? null : requireVerseOn(pageNumber, rawVerseKey, `${at}.verseKey`);
  return { kind, pageNumber, verseKey, value: BATCH_VALUES[kind](value, at, verseKey) };
};

module.exports = {
  KINDS, VERSE_KINDS, MAX_BATCH_OPS,
  requireOneOf, parseAnnotation, parseEdit, parseStrokes, requireDrawingSize, parseBatchOp,
};
