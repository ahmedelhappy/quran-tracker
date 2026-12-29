// The ways to edit what is memorized, outside the daily plan: the whole set, named
// pages, or a unit (juz, hizb, quarter, surah, page, verses).

const UserProgress = require('../models/UserProgress');
const User = require('../models/User');
const clock = require('../utils/clock');
const { startOfYesterday } = require('../utils/dates');
const { badRequest, conflict } = require('../utils/httpError');
const {
  PAGE_BY_NUMBER, compileUnitRange, rangeToPages, addRangeToPage, removeRangeFromPage, isFullPage, pageFraction,
} = require('../utils/segments');
const { knownPageOp, loadTotals, memorizedRows } = require('./progressRows');

const totalsAfterEdit = async (userId) => {
  const { totalMemorized, fullPages, percentage } = await loadTotals(userId);
  return { totalMemorized, fullPages, percentage };
};

// Replaces the memorized set with `pages`. Answers the pages it removed.
//
// A replace deletes every page the client left out, so a client whose view is old
// (another tab or device marked pages since it loaded) or empty (its load failed) would
// wipe real progress with one save (H-02). So a removal has to be named: `confirmed`
// lists the pages the client expects to lose. If the replace would remove any other,
// nothing is written and the answer is a 409 with the pages it would have removed, for
// the client to show and confirm.
const replaceMemorized = async (userId, pages, confirmed) => {
  const keep = new Set(pages);
  const expected = new Set(confirmed);
  const rows = await memorizedRows(userId, { pageNumber: 1 });
  const wouldRemove = rows.map((row) => row.pageNumber).filter((page) => !keep.has(page)).sort((a, b) => a - b);
  const unconfirmed = wouldRemove.filter((page) => !expected.has(page));
  if (unconfirmed.length) {
    throw conflict(`This would remove ${wouldRemove.length} memorized page(s) the request did not confirm`,
      'CONFIRM_REMOVAL', { data: { wouldRemove, unconfirmed } });
  }

  // Exactly the pages worked out above, never "everything not in the list": that would
  // also catch a page marked since the read.
  if (wouldRemove.length) {
    await UserProgress.deleteMany({ userId, status: 'memorized', pageNumber: { $in: wouldRemove } });
  }
  // A page that is memorized already keeps the verses it has, so one known by half is not
  // made whole by a save that was about something else. Only new pages come in whole.
  if (pages.length) {
    const date = startOfYesterday();
    await UserProgress.bulkWrite(pages.map((page) => knownPageOp(userId, page, { date })));
  }
  return wouldRemove;
};

// Adds and removes named whole pages and touches nothing else, so an old or failed load
// can never cost any other page. An added page becomes whole; a removed one loses its
// progress, whole or part. Answers the new totals.
const changeMemorized = async (userId, { add, remove }) => {
  const both = add.filter((page) => remove.includes(page));
  if (both.length) throw badRequest(`A page cannot be both added and removed (${both.join(', ')})`);
  if (!add.length && !remove.length) throw badRequest('Nothing to change: send add and/or remove');

  const date = startOfYesterday();
  const ops = add.map((page) => knownPageOp(userId, page, { segments: [], date }));
  if (remove.length) ops.push({ deleteMany: { filter: { userId, pageNumber: { $in: remove } } } });
  await UserProgress.bulkWrite(ops, { ordered: true });
  return totalsAfterEdit(userId);
};

// What adding or removing one page's part of a unit does to its row: `op`, the write (none
// when nothing changes), and `page`, how the page ends up. Null: nothing to remove.
const addPart = (userId, row, { pageNumber, fromVerseKey, toVerseKey }, date) => {
  // A page known whole stays whole. Its `segments` are empty, so merging into them would
  // read the new verses as all there is, and cut the page down to them.
  if (row?.status === 'memorized' && isFullPage(row)) {
    return { page: { pageNumber, fraction: 1, full: true } };
  }
  const { segments, full } = addRangeToPage(row?.segments, fromVerseKey, toVerseKey, PAGE_BY_NUMBER.get(pageNumber));
  return {
    op: knownPageOp(userId, pageNumber, { segments, date }),
    page: { pageNumber, fraction: pageFraction(pageNumber, segments), full },
  };
};

const removePart = (userId, row, { pageNumber, fromVerseKey, toVerseKey }) => {
  if (row?.status !== 'memorized') return null;
  const filter = { userId, pageNumber };
  const { deleted, segments, full } = removeRangeFromPage(
    row.segments, fromVerseKey, toVerseKey, PAGE_BY_NUMBER.get(pageNumber),
  );
  if (deleted) return { op: { deleteOne: { filter } }, page: { pageNumber, fraction: 0, full: false, removed: true } };
  return {
    op: { updateOne: { filter, update: { $set: { segments } } } },
    page: { pageNumber, fraction: pageFraction(pageNumber, segments), full },
  };
};

// Adds or removes a unit, to the verse. Answers each page it reached and the new totals.
const changeUnit = async (userId, { action, unit, ref }) => {
  const { from, to } = compileUnitRange(unit, ref);
  const parts = rangeToPages(from, to);
  const rows = await UserProgress.find({ userId, pageNumber: { $in: parts.map((part) => part.pageNumber) } });
  const rowByPage = new Map(rows.map((row) => [row.pageNumber, row]));

  const date = startOfYesterday();
  const change = action === 'add' ? addPart : removePart;
  const changes = parts.map((part) => change(userId, rowByPage.get(part.pageNumber), part, date)).filter(Boolean);
  const ops = changes.map(({ op }) => op).filter(Boolean);
  if (ops.length) await UserProgress.bulkWrite(ops);

  return { affectedPages: changes.map(({ page }) => page), ...await totalsAfterEdit(userId) };
};

const resetProgress = async (userId) => {
  await UserProgress.deleteMany({ userId });
  await User.findByIdAndUpdate(userId, {
    currentStreak: 0,
    lastActiveDate: null,
    prevStreak: null,
    prevActiveDate: null,
    planStartDate: clock.now(),
  });
};

module.exports = { replaceMemorized, changeMemorized, changeUnit, resetProgress };
