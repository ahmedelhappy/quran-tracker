const Bookmark = require('../models/Bookmark');
const { handle } = require('../middleware/handle');
const { isDuplicateKey } = require('../utils/errorResponse');
const { badRequest, conflict, notFound } = require('../utils/httpError');
const { ownDocument } = require('../utils/ownDocument');
const { requirePage } = require('../utils/pageNumbers');

// A generous ceiling so the list stays manageable (and can't be abused).
const MAX_BOOKMARKS = 100;
const MAX_LABEL_LENGTH = 50;
const ANY_CASE = { locale: 'en', strength: 2 };

const bookmarkNotFound = () => notFound('Bookmark not found', 'BOOKMARK_NOT_FOUND');

const parseLabel = (raw) => {
  const label = (raw ?? '').trim();
  if (label.length > MAX_LABEL_LENGTH) {
    throw badRequest(`Label cannot exceed ${MAX_LABEL_LENGTH} characters`, 'BOOKMARK_LABEL_TOO_LONG');
  }
  return label;
};

const except = (bookmark) => (bookmark ? { _id: { $ne: bookmark._id } } : {});

// A page holds any number of bookmarks with different names, but at most ONE without a name:
// two of those would both read "Page N". This is the unnamed one already on the page, if any,
// apart from the bookmark being changed.
const unnamedOn = (userId, pageNumber, changing) =>
  Bookmark.findOne({ userId, pageNumber, label: '', ...except(changing) });
const unnamedClash = (where, fields) =>
  conflict(`${where} already has a bookmark without a name`, 'BOOKMARK_UNNAMED_EXISTS', fields);

// A name is used once a person, whatever its case.
const requireFreeName = async (userId, label, changing) => {
  const taken = await Bookmark.findOne({ userId, label, ...except(changing) }).collation(ANY_CASE);
  if (taken) throw conflict('You already have a bookmark with this name', 'BOOKMARK_NAME_TAKEN');
};

// Runs a write. The checks before it can be passed by two requests at once; the unique index
// then stops the second, which gets the same answer the check would have given.
const saveUnlessClash = async (write) => {
  try {
    return await write();
  } catch (error) {
    if (isDuplicateKey(error)) throw unnamedClash('This page');
    throw error;
  }
};

const summaryOf = ({ _id, pageNumber, label }) => ({ _id, pageNumber, label });

// GET /api/bookmarks — by page, then by name (the unnamed one first).
exports.getBookmarks = handle('GetBookmarks', 'Error fetching bookmarks', async (req, res) => {
  const bookmarks = await Bookmark.find({ userId: req.user._id }).sort({ pageNumber: 1, label: 1 });
  res.status(200).json({ success: true, data: bookmarks });
});

// POST /api/bookmarks { pageNumber, label? }
exports.addBookmark = handle('AddBookmark', 'Error adding bookmark', async (req, res) => {
  const userId = req.user._id;
  const pageNumber = requirePage(req.body.pageNumber, 'pageNumber', 'INVALID_PAGE');
  const label = parseLabel(req.body.label);

  if (label) await requireFreeName(userId, label);
  else if (await unnamedOn(userId, pageNumber)) throw unnamedClash(`Page ${pageNumber}`);

  if (await Bookmark.countDocuments({ userId }) >= MAX_BOOKMARKS) {
    throw badRequest(`You've reached the ${MAX_BOOKMARKS}-bookmark limit. Remove one to add another.`, 'BOOKMARK_LIMIT');
  }
  const bookmark = await saveUnlessClash(() => Bookmark.create({ userId, pageNumber, label }));
  res.status(201).json({ success: true, data: bookmark });
});

// Saves the changes, removing the bookmark they replace first so the one-unnamed-a-page
// index holds throughout. If the save then fails, the replaced one is put back.
const saveReplacing = async (bookmark, changes, replaced) => {
  if (replaced) await Bookmark.deleteOne({ _id: replaced._id });
  try {
    return await Bookmark.findOneAndUpdate(
      { _id: bookmark._id, userId: bookmark.userId },
      { $set: changes },
      { returnDocument: 'after', runValidators: true },
    );
  } catch (error) {
    if (replaced) await Bookmark.collection.insertOne(replaced.toObject()).catch(() => {});
    throw error;
  }
};

// PUT /api/bookmarks/:id { label?, pageNumber?, replace? } — rename and/or move. Everything
// is checked before anything is written, so a request with both fields applies both or
// neither. Only a second unnamed bookmark on a page can clash: that is a 409 naming the one
// already there, and with replace: true that one goes and this one is saved in the same
// request, so the client never has to race two calls.
exports.updateBookmark = handle('UpdateBookmark', 'Error updating bookmark', async (req, res) => {
  const bookmark = await Bookmark.findOne(ownDocument(req, bookmarkNotFound));
  if (!bookmark) throw bookmarkNotFound();

  const pageNumber = req.body.pageNumber === undefined
    ? bookmark.pageNumber
    : requirePage(req.body.pageNumber, 'pageNumber', 'INVALID_PAGE');
  const label = req.body.label === undefined ? bookmark.label : parseLabel(req.body.label);
  const changes = {
    ...(pageNumber !== bookmark.pageNumber && { pageNumber }),
    ...(label !== bookmark.label && { label }),
  };
  if (!Object.keys(changes).length) {
    res.status(200).json({ success: true, data: bookmark });
    return;
  }

  const replaced = label === '' ? await unnamedOn(bookmark.userId, pageNumber, bookmark) : null;
  if (replaced && req.body.replace !== true) {
    throw unnamedClash(`Page ${pageNumber}`, { conflict: summaryOf(replaced) });
  }
  // Its own name in another case is fine.
  if (changes.label) await requireFreeName(bookmark.userId, label, bookmark);

  const updated = await saveUnlessClash(() => saveReplacing(bookmark, changes, replaced));
  res.status(200).json({ success: true, data: updated, ...(replaced && { replaced: summaryOf(replaced) }) });
});

// DELETE /api/bookmarks/:id
exports.deleteBookmark = handle('DeleteBookmark', 'Error removing bookmark', async (req, res) => {
  if (!(await Bookmark.findOneAndDelete(ownDocument(req, bookmarkNotFound)))) throw bookmarkNotFound();
  res.status(200).json({ success: true, message: 'Bookmark removed' });
});
