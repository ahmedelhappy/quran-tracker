import { describe, expect, it } from 'vitest';
import { afterVerse, verseToPrepare } from './recitationOrder';

// Plays from `ord` and lists what is said, at most `max` verses.
const recite = (repeat, ord, max = 20) => {
  const heard = [];
  let at = { ord, said: 0, passes: 0 };
  while (at.ord != null && heard.length < max) { heard.push(at.ord); at = afterVerse(repeat, at); }
  return heard;
};

describe('what is recited', () => {
  it('straight on, and it ends with the last verse', () => {
    expect(recite({ mode: 'off' }, 5, 3)).toEqual([5, 6, 7]);
    expect(recite({ mode: 'off' }, 6235)).toEqual([6235, 6236]);
  });
  it('each verse as often as asked, then the next', () => {
    expect(recite({ mode: 'verse', verse: 3 }, 1, 7)).toEqual([1, 1, 1, 2, 2, 2, 3]);
    expect(recite({ mode: 'verse', verse: Infinity }, 9, 4)).toEqual([9, 9, 9, 9]);
    expect(recite({ mode: 'verse', verse: 2 }, 6236)).toEqual([6236, 6236]);
  });
  it('a passage: every verse takes its turns before the next, then the passage runs again', () => {
    const passage = { mode: 'range', start: 3, end: 4, each: 2, whole: 2 };
    expect(recite(passage, 3)).toEqual([3, 3, 4, 4, 3, 3, 4, 4]);
    expect(recite({ ...passage, start: 4, each: 1, whole: 3 }, 4)).toEqual([4, 4, 4]); // one verse
    expect(recite({ ...passage, each: 1, whole: Infinity }, 3, 5)).toEqual([3, 4, 3, 4, 3]);
  });
  it('counts the passes for the display', () => {
    const passage = { mode: 'range', start: 3, end: 4, each: 1, whole: 3 };
    expect(afterVerse(passage, { ord: 4, said: 0, passes: 1 })).toEqual({ ord: 3, said: 0, passes: 2 });
    expect(afterVerse(passage, { ord: 4, said: 0, passes: 2 })).toEqual({ ord: null, said: 0, passes: 0 });
  });
});

it('the verse to prepare is the next different one, and the start again after a passage', () => {
  expect(verseToPrepare({ mode: 'verse' }, 7)).toBe(8);
  expect(verseToPrepare({ mode: 'range', start: 3, end: 5 }, 5)).toBe(3);
  expect(verseToPrepare({ mode: 'off' }, 6236)).toBeNull();
  expect(verseToPrepare({ mode: 'off' }, null)).toBeNull();
});
