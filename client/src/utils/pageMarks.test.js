import { describe, expect, it } from 'vitest';
import { marksOfRun, pageMarks } from './pageMarks';

describe('pageMarks', () => {
  const marks = pageMarks([
    { kind: 'highlight', verseKey: '2:1', color: 'green' },
    { kind: 'highlight', verseKey: '2:2', color: 'pink', wordFrom: 3, wordTo: 4 },
    { kind: 'note', verseKey: '2:1', text: 'x' },
    { kind: 'hard', verseKey: '2:2' },
    { kind: 'hard', verseKey: null },
    { kind: 'text', text: 'label' },
    { kind: 'drawing', strokes: [{ tool: 'pen' }] },
  ]);

  it('tints a whole verse, or only the words a highlight names', () => {
    expect(marks.colorOf('2:1', 9)).toBe('green');
    expect([2, 3, 4, 5].map((word) => marks.colorOf('2:2', word))).toEqual([null, 'pink', 'pink', null]);
    expect(marks.colorOf('2:3', 1)).toBe(null);
  });

  it("tells a verse's flag from the page's", () => {
    expect([...marks.hardVerses]).toEqual(['2:2']);
    expect(marks.pageIsHard).toBe(true);
  });

  it('hands over notes, labels and ink', () => {
    expect([...marks.noteVerses]).toEqual(['2:1']);
    expect(marks.texts).toHaveLength(1);
    expect(marks.ink).toEqual([{ tool: 'pen' }]);
    expect(pageMarks([]).ink).toEqual([]);
  });
});

describe('marksOfRun', () => {
  const run = [{ verseKey: '2:5', page: 2 }, { verseKey: '2:6', page: 3 }];
  const mark = (kind, verseKey, pageNumber, color) => ({ kind, verseKey, pageNumber, color });

  it('says how much of the run each mark covers', () => {
    expect(marksOfRun(run, [
      mark('highlight', '2:5', 2, 'green'), mark('highlight', '2:6', 3, 'green'), mark('hard', '2:6', 3),
    ])).toEqual({ colors: { green: 'all' }, hard: 'some' });
    expect(marksOfRun(run, [])).toEqual({ colors: {}, hard: 'none' });
  });

  it('counts the oldest highlight of a verse, and only on the page it belongs to', () => {
    expect(marksOfRun(run, [
      mark('highlight', '2:5', 2, 'blue'), mark('highlight', '2:5', 2, 'pink'), mark('highlight', '2:6', 2, 'pink'),
    ]).colors).toEqual({ blue: 'some' });
  });
});
