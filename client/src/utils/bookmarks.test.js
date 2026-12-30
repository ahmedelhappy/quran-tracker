import { describe, expect, it } from 'vitest';
import { bookmarkFrom, inOrder, isUsable, unnamedOn } from './bookmarks';

const mark = (_id, pageNumber, label = '') => ({ _id, pageNumber, label });

describe('bookmarks', () => {
  it('go by page, then by name with the unnamed first', () => {
    const list = [mark('a', 50, 'b'), mark('b', 2, 'z'), mark('c', 50), mark('d', 50, 'a')];
    expect(inOrder(list).map((b) => b._id)).toEqual(['b', 'c', 'd', 'a']);
    expect(list[0]._id).toBe('a'); // a new list: the old one is still on screen
  });

  it('are left out when they could not be drawn', () => {
    expect([mark('a', 1), { _id: 'a', pageNumber: 604 }].every(isUsable)).toBe(true);
    expect([null, 'x', mark(5, 1), mark('a', 0), mark('a', 605), mark('a', 1.5), mark('a', 1, 7)].some(isUsable)).toBe(false);
  });

  it('come out of a reply, or the reply is an error', () => {
    expect(bookmarkFrom({ data: { data: mark('a', 1) } })).toEqual(mark('a', 1));
    expect(() => bookmarkFrom({ data: '<!doctype html>' })).toThrow('Unexpected bookmark reply');
  });

  it('leave room for one unnamed on a page', () => {
    const list = [mark('a', 50, 'named'), mark('b', 50), mark('c', 51)];
    expect(unnamedOn(list, 50)._id).toBe('b');
    expect(unnamedOn(list, 50, { _id: 'b' })).toBeUndefined();
    expect(unnamedOn(list, 52)).toBeUndefined();
  });
});
