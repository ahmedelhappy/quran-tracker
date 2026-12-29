import { describe, expect, it } from 'vitest';
import { daysSince, dayNumber, dayOfYear, utcDate } from './dates';

describe('dates', () => {
  it('names a day in UTC, whatever the hour', () => {
    expect(utcDate('2026-12-29T23:59:59Z')).toBe('2026-12-29');
    expect(utcDate('2026-12-30T00:00:00Z')).toBe('2026-12-30');
  });

  it('counts calendar days, not spans of 24 hours', () => {
    expect(daysSince('2026-12-28T23:00:00Z', '2026-12-29T01:00:00Z')).toBe(1);
    expect(daysSince('2026-12-29T00:00:00Z', '2026-12-29T23:00:00Z')).toBe(0);
    expect(dayNumber('1970-01-02T05:00:00Z')).toBe(1);
  });

  it('knows the day of the year', () => {
    expect(dayOfYear(new Date(2026, 0, 1, 12))).toBe(1);
    expect(dayOfYear(new Date(2026, 1, 1, 12))).toBe(32);
  });
});
