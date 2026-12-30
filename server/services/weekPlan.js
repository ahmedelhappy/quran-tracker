// The next six days, if the plan is followed: how many new pages and reviews each
// one holds, and which pages are new.

const clock = require('../utils/clock');
const { addDays, dayOf, isOnDay, startOfDay } = require('../utils/dates');
const { TOTAL_PAGES } = require('../utils/pageNumbers');
const { PAGE_BY_NUMBER, addRangeToPage } = require('../utils/segments');
const { coverageOf, isHalfPagePlan, nextNewItems } = require('./memorizationOrder');
const { cycleReviewTarget, isRestDay, newPageTarget, recentReviewLimit } = require('./dayPlan');
const { memorizedRows, totalsOf } = require('./progressRows');
const { pageCards } = require('./pageInfo');

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYS_AHEAD = 6;
const RECENT_DAYS = 3; // the recent reviews of a day come from the active days just before it

// A half-page plan's items one after the other, each taken as done before the next
// is chosen: the day after a first half brings the rest of that page.
function* halfPagesInTurn(user, { full, partial }) {
  const done = { full: new Set(full), partial: new Map(partial) };
  for (;;) {
    const [item] = nextNewItems(user, done, 1);
    if (!item) return;
    yield item;
    const { pageNumber, fromVerseKey, toVerseKey } = item;
    const page = addRangeToPage(done.partial.get(pageNumber), fromVerseKey, toVerseKey, PAGE_BY_NUMBER.get(pageNumber));
    if (page.full) {
      done.full.add(pageNumber);
      done.partial.delete(pageNumber);
    } else {
      done.partial.set(pageNumber, page.segments);
    }
  }
}

// The next `count` values of an iterator that is read bit by bit (its own take()
// would close it).
const takeNext = (iterator, count) => {
  const taken = [];
  for (let i = 0; i < count; i++) {
    const { value, done } = iterator.next();
    if (done) break;
    taken.push(value);
  }
  return taken;
};

const sum = (numbers) => numbers.reduce((total, n) => total + n, 0);

const planWeek = (user, rows, now = clock.now()) => {
  const today = startOfDay(now);
  const { isHafiz } = totalsOf(rows);
  const byHalves = isHalfPagePlan(user);
  const pagesPerItem = byHalves ? 0.5 : 1;
  const newItemsOn = (date) => (isRestDay(user, date) ? 0 : newPageTarget(user, date, isHafiz));

  const coverage = coverageOf(rows);
  const upcoming = byHalves
    ? halfPagesInTurn(user, coverage)
    : nextNewItems(user, coverage, TOTAL_PAGES).values();

  // Today's own items come off the list first, or tomorrow would show them again.
  const todayTarget = newItemsOn(today);
  const doneToday = rows.filter((row) => isOnDay(row.memorizedDate, dayOf(today))).length;
  let itemsBefore = Math.max(0, todayTarget - doneToday);
  takeNext(upcoming, itemsBefore);

  // Pages memorized on each of the last active days: what a day's recent reviews
  // are drawn from, so the week's totals match the dashboard's.
  let recentDays = todayTarget > 0 ? [todayTarget * pagesPerItem] : [];

  return Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = addDays(today, i + 1);
    const day = { date: dayOf(date), dayName: DAY_NAMES[date.getUTCDay()] };
    if (isRestDay(user, date)) return { ...day, isOffDay: true, newPagesCount: 0, reviewPagesCount: 0, items: [] };

    const target = newItemsOn(date);
    const items = takeNext(upcoming, target);

    // The cycle grows with the pages memorized by then. Halves do not count: each
    // one only fills part of a page, so they are no measure of pages added.
    const pagesByThen = byHalves ? rows.length : Math.min(TOTAL_PAGES, rows.length + itemsBefore);
    const recentReviews = isHafiz ? 0 : Math.min(recentReviewLimit(user), sum(recentDays));
    const reviewPagesCount = cycleReviewTarget(user, pagesByThen, isHafiz) + recentReviews;

    itemsBefore += target;
    recentDays = [...recentDays, target * pagesPerItem].slice(-RECENT_DAYS);
    return { ...day, isOffDay: false, newPagesCount: target, reviewPagesCount, items };
  });
};

const getWeek = async (user) => {
  const days = planWeek(user, await memorizedRows(user._id, { pageNumber: 1, memorizedDate: 1, segments: 1 }));
  const { newCard } = await pageCards(days.flatMap((day) => day.items.map((item) => item.pageNumber)));
  // A half-page plan names the half. A whole-page plan names the page alone, even
  // for the rest of a page started earlier.
  const cardFor = (item) => newCard(isHalfPagePlan(user) ? item : { pageNumber: item.pageNumber });

  return days.map(({ items, ...day }) => {
    const newPagesInfo = items.map(cardFor);
    return {
      ...day,
      ...(day.isOffDay ? { newPage: null } : { newPagesForDay: items.map((item) => item.pageNumber) }),
      newPageInfo: newPagesInfo[0] ?? null,
      newPagesInfo,
    };
  });
};

module.exports = { getWeek };
