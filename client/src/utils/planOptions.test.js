import { describe, it, expect } from 'vitest';
import { parsePages, paceLoad, startPageOf, optionForPage, daysToFinish, inWords, weekOrder } from './planOptions';

describe('plan options', () => {
  it('takes pages a day in halves, from 0.5 to 10', () => {
    expect(['0.5', '1.4', '2.75', '10'].map(parsePages)).toEqual([0.5, 1.5, 3, 10]);
    expect(['', '0', '0.4', '10.5', 'x'].map(parsePages)).toEqual([null, null, null, null, null]);
  });

  it('counts a review pace the way the server does', () => {
    // 126.5 pages: 127 over 10 days.
    expect(paceLoad('standard', 126.5)).toEqual({ pages: 13, days: 10 });
    expect(paceLoad('light', 23)).toEqual({ pages: 2, days: 12 });
    // Never more than 40 a day, and then it takes longer than the pace's name says.
    expect(paceLoad('strong', 500)).toEqual({ pages: 40, days: 13 });
    // A Hafiz's own schedule.
    expect(paceLoad('strong', 604)).toEqual({ pages: 87, days: 7 });
    expect(paceLoad('standard', 0)).toEqual({ pages: null, days: 10 });
  });

  it('names a starting page and finds it again', () => {
    expect(startPageOf('juz-2')).toBe(22);
    expect(startPageOf('surah-18')).toBe(293);
    expect(optionForPage(22)).toBe('juz-2');
    expect(optionForPage(293)).toBe('surah-18');
    expect(optionForPage(300)).toBeNull();
    // Three surahs start on page 604: any of them leads there.
    expect(startPageOf(optionForPage(604))).toBe(604);
  });

  it('estimates the finish from working days only, in a unit people use', () => {
    expect(daysToFinish({ remaining: 604, pagesPerDay: 1, offDays: [] })).toBe(604);
    expect(daysToFinish({ remaining: 70, pagesPerDay: 2, offDays: [5, 6] })).toBe(49);
    expect(daysToFinish({ remaining: 0, pagesPerDay: 1, offDays: [] })).toBe(0);
    expect(inWords(604)).toEqual({ value: 1.7, unit: 'years' });
    expect(inWords(120)).toEqual({ value: 4, unit: 'months' });
    expect(inWords(49)).toEqual({ value: 7, unit: 'weeks' });
    expect(inWords(5)).toEqual({ value: 5, unit: 'days' });
    expect(inWords(0)).toBeNull();
  });

  it('starts the week where the reader\'s week starts', () => {
    expect(weekOrder(true)[0]).toBe(6);
    expect(weekOrder(false)[0]).toBe(1);
  });
});
