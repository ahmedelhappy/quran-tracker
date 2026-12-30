// Saves an onboarding: the memorized pages, the verse ranges of the pages known in
// part, the daily goal and the plan, all or nothing (L-18). It used to be several
// requests, and a failure part-way left an account that counted as onboarded with
// only some of its pages and the default plan. Now:
//   1. everything is checked before anything is written (a 400 writes nothing);
//   2. the progress rows go in one ordered bulk write; if it fails, the rows it
//      touched are put back as they were before the request;
//   3. last, ONE update of the account sets the goal, the plan and
//      onboardingComplete together. A single-document write is atomic, so the flag
//      is never set without the plan, nor before every page is saved. If it fails,
//      the rows of step 2 are put back as well.
// Every write is an upsert of a final value, so a retry after any failure, even one
// whose answer was lost after the server finished, lands on the same state.
//
// What this cannot undo: the process dying between steps 2 and 3 (or a restore that
// itself fails) leaves step 2's rows on an account that is not onboarded, and a retry
// with a SMALLER selection would keep the pages it dropped. A retry does not clear
// them, because it cannot tell them from progress the account had before: someone
// signed in but not onboarded can already save pages from the Library. A marker on
// every row would tell them apart; for a crash in a window of one write, the person
// can still correct the pages in Settings.
//
// Why not a multi-document transaction: Atlas would support one, but the local and CI
// databases are a standalone mongod, which refuses transactions, and a second code
// path for them would be the untested one.

const UserProgress = require('../models/UserProgress');
const User = require('../models/User');
const clock = require('../utils/clock');
const { startOfYesterday } = require('../utils/dates');
const { HttpError, badRequest } = require('../utils/httpError');
const { MAX_PAGE, requirePageList } = require('../utils/pageNumbers');
const { MIN_DAILY_GOAL, MAX_DAILY_GOAL, parsePlanSettings } = require('../utils/settings');
const { PAGE_BY_NUMBER, addRangeToPage, compileUnitRange, isFullPage, rangeToPages } = require('../utils/segments');
const { knownPageOp } = require('./progressRows');

const badRanges = (message) => badRequest(message, 'INVALID_VERSE_RANGES');

// The pages a verse range covers, in parts: [{ pageNumber, fromVerseKey, toVerseKey }].
const partsOf = (range) => {
  try {
    const { from, to } = compileUnitRange('verses', range);
    return rangeToPages(from, to);
  } catch (error) {
    throw badRanges(error.message);
  }
};

// Step 1: the request, checked. `parts` holds what is left of the selection beside the
// whole pages, such as the mid-page ends of a surah or a hizb: page → its parts.
const parseSelection = (body) => {
  const pages = body.memorizedPages === undefined
    ? []
    : requirePageList(body.memorizedPages, 'memorizedPages', 'INVALID_PAGE');

  const ranges = body.verseRanges ?? [];
  if (!Array.isArray(ranges) || ranges.length > MAX_PAGE) {
    throw badRanges(`verseRanges must be an array of at most ${MAX_PAGE} ranges`);
  }
  const whole = new Set(pages);
  const parts = new Map();
  for (const part of ranges.flatMap(partsOf)) {
    if (whole.has(part.pageNumber)) continue;
    parts.set(part.pageNumber, [...(parts.get(part.pageNumber) ?? []), part]);
  }

  return {
    pages,
    parts,
    plan: parsePlanSettings(body),
    dailyGoal: Math.min(Math.max(parseFloat(body.dailyNewPages) || 1, MIN_DAILY_GOAL), MAX_DAILY_GOAL),
  };
};

// Overwrites whatever the page had: onboarding is where its history starts.
const wholePageOp = (userId, pageNumber, date) => ({
  updateOne: {
    filter: { userId, pageNumber },
    update: {
      $set: { status: 'memorized', memorizedDate: date, lastReviewedDate: date, reviewCount: 0, segments: [] },
    },
    upsert: true,
  },
});

const progressOps = (userId, { pages, parts }, before) => {
  const date = startOfYesterday();
  const memorizedBefore = new Map(before.filter((row) => row.status === 'memorized').map((row) => [row.pageNumber, row]));

  const partOps = [...parts]
    // A page already known whole stays whole: merged into its empty `segments`, the new
    // verses would read as all there is and cut it down.
    .filter(([pageNumber]) => !(memorizedBefore.has(pageNumber) && isFullPage(memorizedBefore.get(pageNumber))))
    .map(([pageNumber, pageParts]) => {
      const segments = pageParts.reduce(
        (known, part) => addRangeToPage(known, part.fromVerseKey, part.toVerseKey, PAGE_BY_NUMBER.get(pageNumber)).segments,
        memorizedBefore.get(pageNumber)?.segments ?? [],
      );
      return knownPageOp(userId, pageNumber, { segments, date });
    });
  return [...pages.map((pageNumber) => wholePageOp(userId, pageNumber, date)), ...partOps];
};

// Puts the rows of `pages` back to `before`: rows made since are deleted, rows changed
// since are restored as they were.
const restoreRows = async (userId, pages, before) => {
  const existed = new Set(before.map((row) => row.pageNumber));
  const created = pages.filter((page) => !existed.has(page));
  if (created.length) await UserProgress.deleteMany({ userId, pageNumber: { $in: created } });
  if (before.length) {
    await UserProgress.bulkWrite(before.map((row) => ({
      replaceOne: { filter: { _id: row._id }, replacement: row, upsert: true },
    })));
  }
};

// The account may be left with part of this selection while it is not onboarded. Logs
// everything needed to repair it by hand, and answers ONBOARDING_PARTIAL rather than a
// plain error, so the client does not promise that nothing was saved.
const partlySaved = (why, { userId, touched, writeError, ...errors }) => {
  console.error(`Onboarding: ${why}; the account may keep part of the selection`,
    { userId: String(userId), touched, writeError, ...errors });
  return new HttpError(500, 'Onboarding failed part-way, and some of the pages may already be saved',
    { code: 'ONBOARDING_PARTIAL', cause: writeError });
};

// The account was deleted while this request ran. Deleting removes the progress first
// and the account last, so every row under this id is an orphan now: remove them, and
// answer as the auth check does for a deleted account.
const accountGone = async (userId) => {
  await UserProgress.deleteMany({ userId })
    .catch((err) => console.error('Onboarding: could not remove the rows of a deleted account', { userId: String(userId), err }));
  return new HttpError(401, 'User not found', { code: 'NOT_AUTHORIZED' });
};

// Sets the goal, the plan and the flag. Answers how many accounts it found: 0 when the
// account is gone.
const markOnboarded = async (userId, { plan, dailyGoal }) => {
  const { matchedCount } = await User.updateOne({ _id: userId }, {
    $set: { ...plan, dailyNewPages: dailyGoal, planStartDate: clock.now(), onboardingComplete: true },
  });
  return matchedCount;
};

const saveOnboarding = async (userId, selection) => {
  const touched = [...selection.pages, ...selection.parts.keys()];
  const before = touched.length
    ? await UserProgress.find({ userId, pageNumber: { $in: touched } }).lean()
    : [];
  const ops = progressOps(userId, selection, before);

  const undoRows = async (writeError) => {
    try {
      await restoreRows(userId, touched, before);
    } catch (restoreError) {
      throw partlySaved('could not put the progress rows back', { userId, touched, writeError, restoreError });
    }
  };
  // After a failed step 3. A write-concern timeout can arrive AFTER the update was
  // applied, and then the rows must stay, so they are undone only when a fresh read
  // shows the account not onboarded. If that read fails they are left as well: they
  // hold exactly what this request was saving.
  const undoRowsUnlessOnboarded = async (writeError) => {
    let account;
    try {
      account = await User.findById(userId, { onboardingComplete: 1 }).lean();
    } catch (readError) {
      throw partlySaved('could not re-read the account after a failed update', { userId, touched, writeError, readError });
    }
    if (!account) throw await accountGone(userId);
    if (!account.onboardingComplete) await undoRows(writeError);
  };

  if (ops.length) {
    try {
      await UserProgress.bulkWrite(ops, { ordered: true });
    } catch (writeError) {
      // Some rows may have gone in: put them back, so onboarding can be sent again.
      await undoRows(writeError);
      throw writeError;
    }
  }

  let accounts;
  try {
    accounts = await markOnboarded(userId, selection);
  } catch (writeError) {
    // The rows must go too: the client shows an empty selection again, and a smaller
    // one sent then would keep the pages it dropped.
    if (ops.length) await undoRowsUnlessOnboarded(writeError);
    throw writeError;
  }
  if (accounts === 0) throw await accountGone(userId);
};

module.exports = { parseSelection, saveOnboarding };
