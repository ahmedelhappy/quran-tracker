import { describe, it, expect } from 'vitest';
import { HIZB_RANGES } from '../data/hizbRanges';
import { matchSurahNames, parseJumps } from './searchJumps';

describe('parseJumps', () => {
  it('reads a verse reference in any separator or digit script', () => {
    for (const q of ['2:255', '2.255', '2/255', '2-255', '2 255', '٢:٢٥٥']) {
      expect(parseJumps(q)[0], q).toEqual({ type: 'verse', surahNumber: 2, ayahNumber: 255 });
    }
  });

  it('refuses a verse the surah does not have', () => {
    expect(parseJumps('2:287').some((j) => j.type === 'verse')).toBe(false);
    expect(parseJumps('115:1').some((j) => j.type === 'verse')).toBe(false);
  });

  it('reads a surah name with an ayah number, in Arabic or a common spelling', () => {
    const want = { type: 'verse', surahNumber: 2, ayahNumber: 255 };
    for (const q of ['البقرة 255', 'Al-Baqarah 255', 'baqara 255', '255 البقرة', 'سورة البقرة 255']) {
      expect(parseJumps(q), q).toContainEqual(want);
    }
  });

  it('reads pages, juz and hizb in both languages', () => {
    expect(parseJumps('page 50')).toContainEqual({ type: 'page', page: 50 });
    expect(parseJumps('صفحة ٥٠')).toContainEqual({ type: 'page', page: 50 });
    expect(parseJumps('p50')).toContainEqual({ type: 'page', page: 50 });
    expect(parseJumps('juz 30')).toContainEqual({ type: 'juz', juz: 30, page: 582 });
    expect(parseJumps('جزء 1')).toContainEqual({ type: 'juz', juz: 1, page: 1 });
    expect(parseJumps('hizb 5')).toContainEqual({ type: 'hizb', hizb: 5, page: HIZB_RANGES[4].start });
    expect(parseJumps('page 605')).toEqual([]);
  });

  it('offers a bare number as a page and, up to 114, as a surah', () => {
    expect(parseJumps('50')).toEqual([{ type: 'page', page: 50 }, { type: 'surah', surahNumber: 50 }]);
    expect(parseJumps('300')).toEqual([{ type: 'page', page: 300 }]);
  });

  it('finds a surah by an alias or a loose transliteration', () => {
    expect(parseJumps('yaseen')).toContainEqual({ type: 'surah', surahNumber: 36 });
    expect(parseJumps('surah kahf')).toContainEqual({ type: 'surah', surahNumber: 18 });
    expect(parseJumps('الكهف')).toContainEqual({ type: 'surah', surahNumber: 18 });
  });

  it('answers nothing for an empty query', () => {
    expect(parseJumps('')).toEqual([]);
    expect(parseJumps('   ')).toEqual([]);
    expect(parseJumps(null)).toEqual([]);
  });
});

describe('matchSurahNames', () => {
  it('suggests surahs a name begins while it is being typed', () => {
    expect(matchSurahNames('البق').map((s) => s.number)).toContain(2);
  });

  it('never matches an alias as a prefix ("الله" must not suggest Al-Masad by its alias "اللهب")', () => {
    expect(matchSurahNames('الله').map((s) => s.number)).not.toContain(111);
    expect(matchSurahNames('اللهب').map((s) => s.number)).toContain(111);
  });
});
