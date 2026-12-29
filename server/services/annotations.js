const Annotation = require('../models/Annotation');
const { badRequest, notFound } = require('../utils/httpError');
const { getMetadataForPages } = require('../utils/quranMetadataCache');
const { KINDS, VERSE_KINDS, parseEdit } = require('../utils/annotationRules');

// A generous ceiling per person, so the collection cannot be made to grow without end.
const MAX_ANNOTATIONS = 2000;
const EXCERPT_LENGTH = 80;

const annotationNotFound = () => notFound('Annotation not found', 'ANNOTATION_NOT_FOUND');

// Refuses `more` new annotations when they would go over the ceiling.
const requireRoom = async (userId, more = 1) => {
  if (await Annotation.countDocuments({ userId }) + more > MAX_ANNOTATIONS) {
    throw badRequest(`You've reached the ${MAX_ANNOTATIONS}-annotation limit. Remove some to add more.`, 'ANNOTATION_LIMIT');
  }
};

const listOnPage = (userId, pageNumber) => Annotation.find({ userId, pageNumber }).sort({ createdAt: 1 });

// The annotations on verses of pages `from` to `to`, in one read: the state of a span of
// verses that reaches across pages. Drawings are left out; they can be large, and a span
// never needs them.
const listOnVerses = (userId, from, to) =>
  Annotation.find({ userId, pageNumber: { $gte: from, $lte: to }, kind: { $in: VERSE_KINDS } })
    .sort({ pageNumber: 1, createdAt: 1 });

// Every annotation of one kind (the hard list), each with the surahs of its page, so the
// client can write "Page 255 · Al-Baqarah" without looking the page up.
const listOfKind = async (userId, kind) => {
  const annotations = await Annotation.find({ userId, kind }).sort({ pageNumber: 1, createdAt: 1 });
  const pages = await getMetadataForPages(annotations.map((a) => a.pageNumber));
  return annotations.map((annotation) => {
    const { juzNumber = null, surahName = null, surahNameArabic = null, surahs = null } = pages[annotation.pageNumber] ?? {};
    return { ...annotation.toObject(), juzNumber, surahName, surahNameArabic, surahs };
  });
};

const create = async (userId, fields) => {
  await requireRoom(userId);
  return Annotation.create({ userId, ...fields });
};

const edit = async (query, body) => {
  const annotation = await Annotation.findOne(query);
  if (!annotation) throw annotationNotFound();
  annotation.set(parseEdit(annotation.kind, body));
  return annotation.save();
};

const remove = async (query) => {
  if (!(await Annotation.findOneAndDelete(query))) throw annotationNotFound();
};

// How many annotations of each kind every page has, with the start of its first note: the
// list people jump from page to page with.
const summarize = async (userId) => {
  const counts = await Annotation.aggregate([
    { $match: { userId } },
    { $group: { _id: { pageNumber: '$pageNumber', kind: '$kind' }, count: { $sum: 1 } } },
  ]);
  const notes = await Annotation.find({ userId, kind: 'note' }, { pageNumber: 1, text: 1 })
    .sort({ pageNumber: 1, createdAt: 1 });

  const pages = new Map();
  for (const { _id: { pageNumber, kind }, count } of counts) {
    if (!pages.has(pageNumber)) {
      pages.set(pageNumber, { pageNumber, counts: Object.fromEntries(KINDS.map((k) => [k, 0])), noteExcerpt: null });
    }
    pages.get(pageNumber).counts[kind] = count;
  }
  for (const { pageNumber, text } of notes) {
    const page = pages.get(pageNumber);
    if (page) page.noteExcerpt ??= (text || '').slice(0, EXCERPT_LENGTH);
  }
  return [...pages.values()].sort((a, b) => a.pageNumber - b.pageNumber);
};

module.exports = {
  annotationNotFound, requireRoom, listOnPage, listOnVerses, listOfKind, create, edit, remove, summarize,
};
