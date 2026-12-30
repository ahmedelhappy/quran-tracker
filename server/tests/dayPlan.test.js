// The rules of the daily plan, straight from their functions: no database, no HTTP.
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');

const { newPageTarget } = require('../services/dayPlan');
const { nextNewItems, coverageOf } = require('../services/memorizationOrder');
const { PAGE_BY_NUMBER } = require('../utils/segments');

describe('How many new pages a day holds', () => {
  const plan = (dailyNewPages, fields) => ({ dailyNewPages, planStartDate: new Date('2026-12-01T15:00:00Z'), ...fields });
  const target = (user, iso, isHafiz = false) => newPageTarget(user, new Date(iso), isHafiz);

  test('a goal of 1.5 gives 2, 1, 2, 1, and the number of a day holds all day', () => {
    const byDay = ['01', '02', '03', '04'].map((day) => {
      // The plan started at 15:00: the number used to change at that hour every day.
      const hours = ['00:00:00', '14:59:59', '15:00:01', '23:59:59'].map((time) => target(plan(1.5), `2026-12-${day}T${time}Z`));
      assert.equal(new Set(hours).size, 1, `Dec ${day} changes its number during the day: ${hours}`);
      return hours[0];
    });
    assert.deepEqual(byDay, [2, 1, 2, 1]);
  });

  test('whole goals give the same every day, half a page always gives one item', () => {
    for (const day of ['01', '02', '15']) {
      assert.equal(target(plan(3), `2026-12-${day}T20:00:00Z`), 3);
      assert.equal(target(plan(0.5), `2026-12-${day}T20:00:00Z`), 1);
    }
  });

  test('nothing new while paused, or for a hafiz', () => {
    assert.equal(target(plan(2, { pauseNewMemorization: true }), '2026-12-02T10:00:00Z'), 0);
    assert.equal(target(plan(2), '2026-12-02T10:00:00Z', true), 0);
  });
});

describe('What is memorized next', () => {
  const nothing = coverageOf([]);
  const numbers = (user, coverage, count) => nextNewItems(user, coverage, count).map((item) => item.pageNumber);

  test('from the start, from a page of one\'s own round to the one before it, and from the end', () => {
    assert.deepEqual(numbers({ dailyNewPages: 1 }, nothing, 3), [1, 2, 3]);
    const own = numbers({ dailyNewPages: 1, newMemorizationStartPage: 603 }, nothing, 604);
    assert.deepEqual([own.slice(0, 4), own.at(-1), new Set(own).size], [[603, 604, 1, 2], 602, 604]);
    // Surah by surah backward, but forward inside a long one (Al-Mulk, 562 then 563).
    const fromEnd = numbers({ dailyNewPages: 1, memorizationDirection: 'fromEnd' }, nothing, 604);
    assert.deepEqual([fromEnd.slice(0, 3), new Set(fromEnd).size], [[604, 603, 602], 604]);
    assert.equal(fromEnd[fromEnd.indexOf(562) + 1], 563);
  });

  test('a page known in part gives its rest first, whatever the plan', () => {
    const { verseKeys } = PAGE_BY_NUMBER.get(3);
    const coverage = coverageOf([
      { pageNumber: 1 }, { pageNumber: 2, segments: [] },
      { pageNumber: 3, segments: [{ from: verseKeys[0], to: verseKeys[2] }] },
    ]);
    const rest = { pageNumber: 3, fromVerseKey: verseKeys[3], toVerseKey: verseKeys.at(-1), half: 2 };
    assert.deepEqual(nextNewItems({ dailyNewPages: 1 }, coverage, 2), [rest, { pageNumber: 4 }]);
    assert.deepEqual(nextNewItems({ dailyNewPages: 0.5 }, coverage, 1), [rest]);
  });

  test('a half-page plan splits a page in two; a page of one verse stays one item', () => {
    const halves = nextNewItems({ dailyNewPages: 0.5, newMemorizationStartPage: 48 }, nothing, 3);
    assert.deepEqual(halves.map(({ pageNumber, half }) => [pageNumber, half]), [[48, 1], [49, 1], [49, 2]]);
  });
});
