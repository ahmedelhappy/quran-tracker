import { describe, expect, it } from 'vitest';
import { hasSeveralSurahs, segmentText, surahNamesOf, taskDetail } from './taskLabels';

const t = (key, vars = {}) => `${key}(${Object.values(vars).join(',')})`;
// The two marks that keep a range left to right, made visible.
const shown = (text) => text.replace(/[\u2066\u2069]/g, '|');
const baqarah = { number: 2, name: 'Al-Baqarah', nameArabic: 'البقرة' };
const page = (over) => ({ type: 'new', pageNumber: 50, surahs: [baqarah], firstVerseKey: '2:187', lastVerseKey: '2:190', ...over });

describe('what a page of the plan holds, in words', () => {
  it('names the surah with its verses on a new page, and alone on a review', () => {
    expect(shown(taskDetail(page(), false, t))).toBe('Al-Baqarah · dashboard.versesRange(|187–190|)');
    expect(taskDetail(page({ lastVerseKey: '2:187' }), false, t)).toBe('Al-Baqarah · dashboard.verseSingle(187)');
    expect(taskDetail(page({ type: 'review' }), false, t)).toBe('Al-Baqarah');
  });

  it('leaves the verses out when the whole surah is on the page', () => {
    const fatihah = { surahs: [{ number: 1, name: 'Al-Fatihah' }], firstVerseKey: '1:1', lastVerseKey: '1:7' };
    expect(taskDetail(page(fatihah), false, t)).toBe('Al-Fatihah');
  });

  it('keeps a range left to right in Arabic, in Arabic digits and with a comma between the parts', () => {
    expect(shown(taskDetail(page(), true, t))).toBe('البقرة، dashboard.versesRange(|١٨٧–١٩٠|)');
  });

  it('says nothing beside the number of a page of several surahs, but for its half', () => {
    const surahs = [{ number: 112, name: 'Al-Ikhlas' }, { number: 113, name: 'Al-Falaq' }];
    const segment = { fromVerseKey: '112:1', toVerseKey: '113:2', half: 1 };
    expect(hasSeveralSurahs({ surahs })).toBe(true);
    expect(taskDetail(page({ surahs }), false, t)).toBe('');
    expect(shown(taskDetail(page({ surahs, segment }), false, t))).toBe('dashboard.firstHalf() · |112:1–113:2|');
    expect(surahNamesOf({ surahs }, false)).toBe('Al-Ikhlas · Al-Falaq');
  });

  it('says which half of a page a half-page plan asks for', () => {
    const segment = { fromVerseKey: '2:189', toVerseKey: '2:190', half: 2 };
    expect(shown(taskDetail(page({ segment }), false, t))).toBe('Al-Baqarah · dashboard.secondHalf() · dashboard.versesRange(|189–190|)');
    expect(segmentText({ ...segment, toVerseKey: '2:189' }, false, t)).toBe('dashboard.secondHalf() · dashboard.verseSingle(189)');
    expect(segmentText(null, false, t)).toBeNull();
  });
});
