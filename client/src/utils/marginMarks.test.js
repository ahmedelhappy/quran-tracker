import { describe, expect, it } from 'vitest';
import { marginMarks } from './marginMarks';

const verse = (verseKey, rubElHizb, lines, { sajdah = null, page = 50 } = {}) =>
  ({ verseKey, rubElHizb, sajdah, words: lines.map((lineNumber) => ({ lineNumber, page })) });
const marks = (verses, before) => marginMarks({ page: 50, verses }, before).map(({ kind, line, label }) => `${line} ${kind} ${label ?? ''}`.trim());

describe('the marks in the margin', () => {
  it('name the Juz, the Hizb or the quarter that begins, beside the line it begins on', () => {
    expect(marks([verse('2:1', 8, [1, 2]), verse('2:2', 9, [3, 4]), verse('2:3', 10, [4, 5])], 8))
      .toEqual(['3 juz الجزء ٢', '4 rub ربع الحزب ٣']);
    expect(marks([verse('2:1', 5, [1])], 4)).toEqual(['1 hizb الحزب ٢']);
    expect(marks([verse('2:1', 7, [1])], 6)).toEqual(['1 rub نصف الحزب ٢']);
  });

  it('say nothing of the first verse until the page before is known', () => {
    expect(marks([verse('2:1', 9, [1])], null)).toEqual([]);
    expect(marks([verse('2:1', 9, [1])], 9)).toEqual([]);
  });

  it('put a sajda beside its last word on this page, and only for verses with words here', () => {
    expect(marks([verse('7:206', 36, [12, 13], { sajdah: 1 })], 36)).toEqual(['13 sajda']);
    expect(marks([verse('7:206', 37, [1], { sajdah: 1, page: 51 })], 36)).toEqual([]);
  });

  it('tell marks on one line apart', () => {
    const both = marginMarks({ page: 50, verses: [verse('2:1', 9, [5, 6], { sajdah: 1 }), verse('2:2', 10, [6])] }, 8);
    expect(both.map(({ kind, place, count }) => [kind, place, count])).toEqual([['juz', 0, 1], ['rub', 0, 2], ['sajda', 1, 2]]);
  });
});
