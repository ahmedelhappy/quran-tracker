import { describe, expect, it } from 'vitest';
import { describeRecent } from './recentPageLabels';
import { cleanRecent, RECENT_CAP } from './recentPages';

const at = Date.parse('2026-12-30T10:00:00Z');
const read = (pages, ago = 0, page = pages[0]) => ({ pages, page, at: at - ago });

describe('the recently read pages', () => {
  it('has the newest first, and one entry for pages read alone and then as a spread', () => {
    expect(cleanRecent([read([10], 9000), read([50], 5000), read([9, 10], 100, 10)])).toEqual([read([9, 10], 100, 10), read([50], 5000)]);
  });

  it('keeps the last twelve', () => {
    const many = Array.from({ length: 20 }, (_, i) => read([i * 3 + 1], i));
    expect(cleanRecent(many)).toEqual(many.slice(0, RECENT_CAP));
  });

  it('drops what is not an entry, and mends a page that was not on screen', () => {
    const odd = [null, 7, {}, { pages: [], at }, { pages: [605], at }, { pages: [3, 5], at }, { pages: [4], at: 'today' }];
    expect(cleanRecent([...odd, { pages: [7], page: 99, at }])).toEqual([read([7])]);
    expect(cleanRecent('nothing')).toEqual([]);
  });
});

describe('how one is named', () => {
  const t = (key, vars = {}) => [key.replace('library.recent.', ''), ...Object.values(vars)].join(' ');
  const named = (entry, isArabic = false) => describeRecent(entry, at, { t, isArabic });
  const MINUTE = 60000;

  it('by its page or pages, and the surah it opens with', () => {
    expect(named(read([50]))).toMatchObject({ key: '50', short: '50', label: 'page 50', surah: 'Aal-Imran' });
    expect(named(read([603, 604]), true)).toMatchObject({ key: '603-604', short: '٦٠٣–٦٠٤', label: 'pages 603 604', surah: 'الكافرون' });
  });

  it('says how long ago, coarsely, and after five weeks the date', () => {
    const agos = [0, 59, 60 * 23, 60 * 24 * 6, 60 * 24 * 34].map((minutes) => named(read([1], minutes * MINUTE)).ago);
    expect(agos).toEqual(['ago.now', 'ago.minute 59 59', 'ago.hour 23 23', 'ago.day 6 6', 'ago.week 4 4']);
    expect(named(read([1], 60 * 24 * 36 * MINUTE)).ago).toBe('Nov 24');
    expect(named(read([1], 60 * 24 * 400 * MINUTE)).ago).toBe('Nov 25, 2025');
  });
});
