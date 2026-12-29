// Completing a page from the daily plan, and taking a completion back. Each one
// keeps the state it replaces in a slot of its own on the row (undoNew, undoReview;
// see models/UserProgress.js), so undo puts back what was there instead of guessing.

const UserProgress = require('../models/UserProgress');
const clock = require('../utils/clock');
const { dayOf, isOnDay, startOfYesterday } = require('../utils/dates');
const { HttpError, badRequest, conflict } = require('../utils/httpError');
const { PAGE_BY_NUMBER, addRangeToPage, isFullPage } = require('../utils/segments');
const { planToday } = require('./dayPlan');
const { isHalfPagePlan } = require('./memorizationOrder');
const { rowsForPlan } = require('./progressRows');
const { segmentOf } = require('./pageInfo');

const copyOf = (segments) => (segments ?? []).map(({ from, to }) => ({ from, to }));

// The part of this page that today's plan serves, when saving the whole page instead
// would record more than the plan gave: the first half, on a half-page plan. Null
// when the plan has no such part. The rest of a page finishes it, so for that one
// the whole page is the same thing.
const plannedPart = async (user, pageNumber, row, now) => {
  if (!isHalfPagePlan(user)) return null;
  const { newItems, extraItems } = planToday(user, await rowsForPlan(user._id), now);
  const item = [...newItems, ...extraItems].find((it) => it.pageNumber === pageNumber
    && !addRangeToPage(row?.segments, it.fromVerseKey, it.toVerseKey, PAGE_BY_NUMBER.get(pageNumber)).full);
  return item ? segmentOf(item) : null;
};

// Marks a page memorized: all of it, or the `segment` a half-page plan serves, added
// to what the page already has. alreadyKnow dates it yesterday, so it does not use up
// today's new pages.
const completeNew = async (user, pageNumber, { segment, wholePage, alreadyKnow }, now) => {
  // A segment that is sent must be well formed. A bad one used to be read as "no
  // segment", and the whole page was recorded (H-03).
  if (segment && (typeof segment.fromVerseKey !== 'string' || typeof segment.toVerseKey !== 'string')) {
    throw badRequest('segment must have string fromVerseKey and toVerseKey');
  }

  const row = await UserProgress.findOne({ userId: user._id, pageNumber });
  // A page known whole cannot be memorized again: that dated it today (using up
  // today's new page), a segment would cut it down to a part, and undoing it deleted
  // the page's history (L-11). The client's view was old; nothing is written.
  if (row?.status === 'memorized' && isFullPage(row)) {
    throw conflict(`Page ${pageNumber} is already memorized`, 'ALREADY_MEMORIZED');
  }

  // No segment for a page the plan serves by half: refuse, rather than record the
  // whole page and lose its second half for good (H-03). A caller that means the
  // whole page says so with wholePage (the Library's "mark page memorized") or
  // alreadyKnow ("I already know this page").
  if (!segment && !wholePage && !alreadyKnow) {
    const part = await plannedPart(user, pageNumber, row, now);
    if (part) {
      throw new HttpError(400, `Today's plan serves page ${pageNumber} as part of a page — send its segment, or wholePage: true`,
        { code: 'SEGMENT_REQUIRED', data: { segment: part } });
    }
  }

  const { segments } = segment
    ? addRangeToPage(row?.segments, segment.fromVerseKey, segment.toVerseKey, PAGE_BY_NUMBER.get(pageNumber))
    : { segments: [] };
  const undoNew = row
    ? {
      at: now, existed: true, status: row.status, memorizedDate: row.memorizedDate,
      lastReviewedDate: row.lastReviewedDate, reviewCount: row.reviewCount, segments: copyOf(row.segments),
    }
    : { at: now, existed: false };
  const date = alreadyKnow ? startOfYesterday(now) : now;

  await UserProgress.findOneAndUpdate(
    { userId: user._id, pageNumber },
    { $set: { status: 'memorized', memorizedDate: date, lastReviewedDate: date, segments, undoNew }, $inc: { reviewCount: 1 } },
    { upsert: true, runValidators: true },
  );
};

const completeReview = async (user, pageNumber, now) => {
  const row = await UserProgress.findOne({ userId: user._id, pageNumber, status: 'memorized' });
  if (!row) throw badRequest('Page not found or not memorized yet');
  const { lastReviewedDate, reviewCount } = row;
  await UserProgress.updateOne(
    { _id: row._id },
    {
      $set: { lastReviewedDate: now, undoReview: { at: now, existed: true, lastReviewedDate, reviewCount } },
      $inc: { reviewCount: 1 },
    },
  );
};

// The update that takes back the completion kept in `slot`: the review date and count
// go back to what they were before it. If the other kind of completion came after it
// (its slot is `laterSlot`), that one still stands. Then the row loses only this
// one's count, and the later slot takes over the older state, so undoing that one as
// well lands exactly there.
const takeBack = (slot, before, laterSlot) => {
  const lastReviewedDate = before.lastReviewedDate ?? null;
  const reviewCount = before.reviewCount ?? 0;
  return laterSlot
    ? {
      $set: { [`${laterSlot}.lastReviewedDate`]: lastReviewedDate, [`${laterSlot}.reviewCount`]: reviewCount },
      $inc: { reviewCount: -1 },
      $unset: { [slot]: 1 },
    }
    : { $set: { lastReviewedDate, reviewCount }, $unset: { [slot]: 1 } };
};

const undoMemorized = async (row, today, undoNew, undoReview) => {
  if (!isOnDay(row?.memorizedDate, today)) throw badRequest('Page was not memorized today');

  // Without a snapshot (a completion from before there were any, or the first of two
  // halves done today), a row made today can still go: nothing older is lost with it.
  const startedToday = undoNew ? !undoNew.existed : isOnDay(row.createdAt, today);
  if (startedToday) {
    await UserProgress.deleteOne({ _id: row._id });
    return;
  }
  // An older row without a snapshot: what it looked like before is not known, and
  // deleting it would throw its history away (L-11).
  if (!undoNew) {
    throw conflict(`Page ${row.pageNumber}'s earlier state is unknown, so this completion cannot be undone`, 'UNDO_UNAVAILABLE');
  }

  // The page had progress before today, such as its first half: put that back.
  const update = takeBack('undoNew', undoNew, undoReview?.at > undoNew.at ? 'undoReview' : null);
  Object.assign(update.$set, {
    status: undoNew.status || 'memorized',
    memorizedDate: undoNew.memorizedDate ?? null,
    segments: copyOf(undoNew.segments),
  });
  await UserProgress.updateOne({ _id: row._id }, update);
};

const undoReviewed = async (row, today, undoNew, undoReview) => {
  if (row?.status !== 'memorized') throw badRequest('Page not found or not memorized');
  // Dated today by a 'new' alone: there is no review to undo.
  const onlyNew = undoNew && !undoReview;
  if (!isOnDay(row.lastReviewedDate, today) || onlyNew) throw badRequest('Page was not reviewed today');

  const update = undoReview
    ? takeBack('undoReview', undoReview, undoNew?.at > undoReview.at ? 'undoNew' : null)
    // A review from before there were snapshots: yesterday is the best guess.
    : { $set: { lastReviewedDate: startOfYesterday(), reviewCount: Math.max(0, (row.reviewCount || 0) - 1) } };
  await UserProgress.updateOne({ _id: row._id }, update);
};

// Takes back today's completion of this kind. Both kinds can be live on one page: on
// a half-page plan it can be today's new half and a review of yesterday's half, done
// in either order.
const undo = async (userId, pageNumber, type) => {
  const today = dayOf(clock.now());
  const row = await UserProgress.findOne({ userId, pageNumber }).select('+undoNew +undoReview');
  const madeToday = (snapshot) => (isOnDay(snapshot?.at, today) ? snapshot : null);
  const undoKind = type === 'new' ? undoMemorized : undoReviewed;
  await undoKind(row, today, madeToday(row?.undoNew), madeToday(row?.undoReview));
};

module.exports = { completeNew, completeReview, undo };
