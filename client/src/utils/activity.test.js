import { describe, it, expect } from 'vitest';
import { activityWeeks, hasEarlier, levelOf, monthColumns, runningTotal } from './activity';

const today = Date.parse('2026-12-29T10:00:00Z'); // a Tuesday

describe('activityWeeks', () => {
  it('always shows every week asked for, ending with this one', () => {
    expect(activityWeeks({}, { today, weeks: 17 })).toHaveLength(17);
    const weeks = activityWeeks({}, { today, weekStart: 1 });
    expect(weeks).toHaveLength(26);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.at(-1)[0].date).toBe('2026-12-28'); // Monday
    expect(weeks.at(-1)[1].date).toBe('2026-12-29');
    expect(weeks.at(-1).slice(2)).toEqual([null, null, null, null, null]); // not here yet
  });

  it('begins the week where the reader does', () => {
    expect(activityWeeks({}, { today, weekStart: 6 }).at(-1)[0].date).toBe('2026-12-26'); // Saturday
    expect(activityWeeks({}, { today, weekStart: 0 }).at(-1)[0].date).toBe('2026-12-27'); // Sunday
  });

  it('puts each day\'s pages on it, and the weeks before follow without a gap', () => {
    const byDate = { '2026-12-29': 2, '2026-01-15': 4 };
    const now = activityWeeks(byDate, { today, weekStart: 1 });
    expect(now.at(-1)[1].count).toBe(2);
    const before = activityWeeks(byDate, { today, weekStart: 1, page: 1 });
    const end = Date.parse(before.at(-1).at(-1).date);
    expect(Date.parse(now[0][0].date) - end).toBe(86400000);
    expect(before.flat().find((d) => d.date === '2026-01-15').count).toBe(4);
    expect(hasEarlier(byDate, { today, weekStart: 1 })).toBe(true);
    expect(hasEarlier(byDate, { today, weekStart: 1, page: 1 })).toBe(false);
  });
});

describe('monthColumns', () => {
  it('names a month over the first week that starts in it, where the name has room', () => {
    const weeks = activityWeeks({}, { today, weekStart: 1, weeks: 9 }); // from Monday the 2nd of November
    expect([...monthColumns(weeks)]).toEqual([0, 5]);
    // The first column is October's last week: "Oct" would run into "Nov".
    expect([...monthColumns(activityWeeks({}, { today, weekStart: 1, weeks: 10 }))]).toEqual([1, 6]);
  });
});

describe('levelOf', () => {
  it('fills in by steps', () => {
    expect([0, 1, 2, 3, 4, 5, 20].map(levelOf)).toEqual([0, 1, 2, 3, 3, 4, 4]);
  });
});

describe('runningTotal', () => {
  it('adds up by date and carries on to today', () => {
    expect(runningTotal({ '2026-12-20': 3, '2026-12-01': 100 }, today)).toEqual([
      { time: Date.parse('2026-12-01'), pages: 100 },
      { time: Date.parse('2026-12-20'), pages: 103 },
      { time: Date.parse('2026-12-29'), pages: 103 },
    ]);
  });

  it('has no line to draw from a single day', () => {
    expect(runningTotal({}, today)).toEqual([]);
    expect(runningTotal({ '2026-12-29': 5 }, today)).toEqual([]);
  });
});
