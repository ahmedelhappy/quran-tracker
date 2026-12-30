import { describe, expect, it } from 'vitest';
import { LINES_PER_PAGE, isOrnamental, mayHoldNextHeader, printedLines } from './printedLines';

// One word on each of `lines`, all of them of the verse surah:ayah.
const verse = (surahNumber, ayahNumber, page, lines) => ({
  words: lines.map((lineNumber, i) => ({ surahNumber, ayahNumber, position: i + 1, lineNumber, page })),
});
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
// 'ayah' × 3, 'surah 4', 'basmala 4', … as one short line of text.
const outline = (rows) => rows.map(({ type, surahNumber }) => (surahNumber ? `${type} ${surahNumber}` : type)).join(', ');

describe('printedLines', () => {
  it('is always 15 rows, and keeps the ones the print leaves empty in their place', () => {
    const rows = printedLines(50, [verse(3, 1, 50, [3, 4]), verse(3, 2, 50, [6])]);
    expect(rows.map(({ lineNumber }) => lineNumber)).toEqual(range(1, LINES_PER_PAGE));
    expect(rows[4]).toEqual({ lineNumber: 5, type: 'blank' });
    expect(rows[5].type).toBe('ayah');
  });

  it('puts a surah that begins on the page under its plate and its basmala', () => {
    const rows = printedLines(106, [verse(4, 176, 106, range(1, 5)), verse(5, 1, 106, range(8, 15))]);
    expect(outline(rows.slice(4, 8))).toBe('ayah, surah 5, basmala 5, ayah');
  });

  it('centres the line that ends a surah, and no other', () => {
    const rows = printedLines(106, [verse(4, 176, 106, range(1, 5)), verse(5, 1, 106, range(8, 15))]);
    expect(rows.filter(({ centered }) => centered).map(({ lineNumber }) => lineNumber)).toEqual([5]);
  });

  it('gives At-Tawbah a plate and no basmala', () => {
    const rows = printedLines(187, [verse(9, 1, 187, range(2, 15))]);
    expect(outline(rows.slice(0, 2))).toBe('surah 9, ayah');
  });

  it('gives Al-Fatihah a plate alone, its basmala being its first verse, and centres every line', () => {
    const rows = printedLines(1, [verse(1, 1, 1, [2]), verse(1, 2, 1, [3, 4])]);
    expect(outline(rows.slice(0, 3))).toBe('surah 1, ayah, ayah');
    expect(rows.filter(({ type }) => type === 'ayah').every(({ centered }) => centered)).toBe(true);
    expect([1, 2, 3].map(isOrnamental)).toEqual([true, true, false]);
  });

  it('leaves out the words of a verse that are on another page', () => {
    const across = { words: [...verse(2, 283, 49, [15]).words, ...verse(2, 283, 48, [15]).words] };
    expect(printedLines(48, [across])[14].words).toHaveLength(1);
  });

  // The header of the surah that opens the next page (An-Nisa, 77) where it has too little room there.
  describe('at the foot of a page, before a surah that opens the next', () => {
    const foot = (lastLine, firstLine) => outline(printedLines(
      76, [verse(3, 200, 76, range(1, lastLine))], [verse(4, 1, 77, range(firstLine, 15))],
    ).slice(12));

    it('holds the plate when the basmala alone fits above the first verse', () => {
      expect(foot(14, 2)).toBe('ayah, ayah, surah 4');
    });
    it('holds both when neither does', () => {
      expect(foot(13, 1)).toBe('ayah, surah 4, basmala 4');
    });
    it('holds nothing when both do', () => {
      expect(foot(14, 3)).toBe('ayah, ayah, blank');
    });
    it('never covers a line of text', () => {
      expect(foot(14, 1)).toBe('ayah, ayah, basmala 4');
    });
    it('is left blank while the next page is not to be had', () => {
      expect(outline(printedLines(76, [verse(3, 200, 76, range(1, 14))]).slice(13))).toBe('ayah, blank');
    });
    it('centres the last line above the plate', () => {
      const rows = printedLines(76, [verse(3, 200, 76, range(1, 14))], [verse(4, 1, 77, range(2, 15))]);
      expect(rows[13].centered).toBe(true);
    });
  });
});

describe('mayHoldNextHeader', () => {
  it('says yes where the surah before the next page ends above the last line', () => {
    expect(mayHoldNextHeader(76, [verse(3, 200, 76, range(1, 14))])).toBe(true);
  });
  it('says no where the text goes down to the last line', () => {
    expect(mayHoldNextHeader(76, [verse(3, 200, 76, range(1, 15))])).toBe(false);
  });
  it('says no where no surah begins on the next page', () => {
    expect(mayHoldNextHeader(60, [verse(3, 91, 60, range(1, 14))])).toBe(false);
  });
  it('says no where the surah that ends here is not the one before it', () => {
    expect(mayHoldNextHeader(76, [verse(2, 286, 76, range(1, 14))])).toBe(false);
  });
});
