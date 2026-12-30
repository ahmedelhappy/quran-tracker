import { describe, expect, it } from 'vitest';
import { mergeInk, sameInk } from './ink';

const stroke = (x, color = 'ink') => ({ tool: 'pen', color, width: 3, points: [[x, x], [x + 1, x + 1]] });
const [a, b, c, d] = [1, 2, 3, 4].map((n) => stroke(n * 10));

describe('sameInk', () => {
  it('compares by content, in any order', () => {
    expect(sameInk([a, b], [{ ...b }, { ...a }])).toBe(true);
    expect(sameInk([a], [stroke(10, 'blue')])).toBe(false);
    expect(sameInk([a], [a, b])).toBe(false);
    expect(sameInk(undefined, [])).toBe(false);
  });
});

describe('mergeInk', () => {
  it('keeps the strokes both sides added', () => {
    expect(mergeInk([a], [a, b], [a, c])).toEqual([a, c, b]);
  });
  it('an erase made here still takes, and theirs is not undone', () => {
    expect(mergeInk([a, b], [b], [a, b, c])).toEqual([b, c]); // a erased here
    expect(mergeInk([a, b], [a, b, d], [b])).toEqual([b, d]); // a erased there
  });
  it('a stroke that reached the server already is not drawn twice', () => {
    expect(mergeInk([a], [a, b], [a, b])).toEqual([a, b]);
  });
});
