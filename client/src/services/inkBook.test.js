import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InkBook } from './inkBook';

const stroke = (x) => ({ tool: 'pen', color: 'ink', width: 3, points: [[x, x], [x + 5, x]] });
const [A, B, C] = [stroke(1), stroke(2), stroke(3)];

// A server that keeps one drawing a page and refuses a save that did not start from it, as the real
// one does. `hold()` makes the next save wait until it is let go.
const fakeServer = (stored = {}) => {
  let clock = 0;
  const server = {
    stored: { ...stored },
    requests: [],
    failWith: null,
    waiting: null,
    hold: () => { server.waiting = Promise.withResolvers?.() ?? deferred(); return server.waiting; },
    api: {
      saveDrawing: vi.fn(async ({ pageNumber, strokes, baseUpdatedAt }, token) => {
        server.requests.push({ pageNumber, strokes, baseUpdatedAt, token });
        const { waiting } = server;
        server.waiting = null;
        await waiting?.promise;
        if (server.failWith) throw server.failWith;
        const now = server.stored[pageNumber] ?? null;
        if ((now?.updatedAt ?? null) !== baseUpdatedAt) {
          throw Object.assign(new Error('409'), { response: { status: 409, data: { code: 'DRAWING_CHANGED', data: now } } });
        }
        server.stored[pageNumber] = { strokes, updatedAt: `t${++clock}` };
        return { data: { data: server.stored[pageNumber] } };
      }),
      saveDrawingsOnUnload: vi.fn(),
    },
  };
  return server;
};
const deferred = () => {
  const d = {};
  d.promise = new Promise((resolve, reject) => { d.resolve = resolve; d.reject = reject; });
  return d;
};

const setUp = (stored) => {
  const server = fakeServer(stored);
  const on = { changed: vi.fn(), landed: vi.fn(), saved: vi.fn(), merged: vi.fn(), failed: vi.fn() };
  const book = new InkBook(server.api, on);
  const storedOn = (page) => ({ at: server.stored[page]?.updatedAt ?? null, strokes: server.stored[page]?.strokes ?? [] });
  book.open();
  const show = (...pages) => book.follow(pages, storedOn, 'token');
  return { server, on, book, show, storedOn };
};

describe('InkBook', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('starts from the stored drawing, once it is known', () => {
    const { book, on, storedOn } = setUp({ 5: { strokes: [A], updatedAt: 't0' } });
    expect(book.follow([5], () => null, 'token')).toEqual([]);
    expect(on.changed).toHaveBeenLastCalledWith({}); // no copy yet, so no ink is taken
    expect(book.follow([5], storedOn, 'token')).toEqual([5]);
    expect(on.changed).toHaveBeenLastCalledWith({ 5: [A] });
  });

  it('saves a moment after the last stroke, for the session the page was loaded in', async () => {
    const { book, show, server, on } = setUp();
    show(5);
    book.draw(5, [A]);
    await vi.advanceTimersByTimeAsync(1400);
    book.draw(5, [A, B]);
    await vi.advanceTimersByTimeAsync(1400);
    expect(server.requests).toEqual([]);
    await vi.advanceTimersByTimeAsync(200);
    expect(server.requests).toEqual([{ pageNumber: 5, strokes: [A, B], baseUpdatedAt: null, token: 'token' }]);
    expect(on.landed).toHaveBeenCalledWith(5);
    expect(on.saved).toHaveBeenCalledWith([5]);
  });

  it('keeps ink that is not saved yet when its page turns away, and lets go of the rest', () => {
    const { book, show, on } = setUp();
    show(5, 6);
    book.draw(5, [A]);
    expect(show(7)).toEqual([7, 6]);
    expect(on.changed).toHaveBeenLastCalledWith({ 5: [A], 7: [] });
  });

  it('does not take the stored drawing over ink of its own', () => {
    const { book, show, server } = setUp();
    show(5);
    book.draw(5, [A]);
    server.stored[5] = { strokes: [B], updatedAt: 't9' };
    expect(show(5)).toEqual([]);
    expect(book.strokesOf(5)).toEqual([A]);
  });

  it('merges with what another device drew meanwhile', async () => {
    const { book, show, server, on } = setUp({ 5: { strokes: [A], updatedAt: 't0' } });
    show(5);
    server.stored[5] = { strokes: [A, B], updatedAt: 'other' }; // they added B
    book.draw(5, [C]); // here A was erased and C drawn
    await expect(book.flush()).resolves.toBe(true);
    expect(server.stored[5].strokes).toEqual([B, C]);
    expect(book.strokesOf(5)).toEqual([B, C]);
    expect(on.merged).toHaveBeenCalledWith([5]);
  });

  it('only builds on its own ink when the reply to a save was lost', async () => {
    const { book, show, server, on } = setUp();
    show(5);
    server.failWith = new Error('no answer');
    book.draw(5, [A]);
    await book.flush();
    server.failWith = null;
    server.stored[5] = { strokes: [A], updatedAt: 'landed' }; // it had arrived after all
    book.draw(5, [B]); // A erased since
    await expect(book.flush()).resolves.toBe(true);
    expect(server.stored[5].strokes).toEqual([B]); // A does not come back
    expect(on.merged).not.toHaveBeenCalled();
  });

  it('sends one save of a page at a time, each from what the one before returned', async () => {
    const { book, show, server, on } = setUp();
    show(5);
    const first = server.hold();
    book.draw(5, [A]);
    const one = book.flush();
    await vi.advanceTimersByTimeAsync(0);
    book.draw(5, [A, B]);
    const two = book.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(server.requests).toHaveLength(1);
    first.resolve();
    await Promise.all([one, two]);
    expect(server.requests.map((r) => r.baseUpdatedAt)).toEqual([null, 't1']);
    expect(on.merged).not.toHaveBeenCalled();
  });

  it('keeps failed ink, says so once, and tries again less and less often', async () => {
    const { book, show, server, on } = setUp();
    show(5);
    server.failWith = new Error('offline');
    book.draw(5, [A]);
    await expect(book.flush()).resolves.toBe(false);
    expect(book.isStuck).toBe(true);
    await vi.advanceTimersByTimeAsync(2000);
    await vi.advanceTimersByTimeAsync(3900);
    expect(server.requests).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(100);
    expect(server.requests).toHaveLength(3);
    expect(on.failed).toHaveBeenCalledTimes(1);
    server.failWith = null;
    await vi.advanceTimersByTimeAsync(8000);
    expect(server.stored[5].strokes).toEqual([A]);
    expect(book.isStuck).toBe(false);
  });

  it('does not repeat a save the server refused for good', async () => {
    const { book, show, server } = setUp();
    show(5);
    server.failWith = Object.assign(new Error('413'), { response: { status: 413, data: {} } });
    book.draw(5, [A]);
    await book.flush();
    await vi.advanceTimersByTimeAsync(60000);
    expect(server.requests).toHaveLength(1);
  });

  it('forgets the unsaved ink when told to', async () => {
    const { book, show, server } = setUp();
    show(5);
    server.failWith = new Error('offline');
    book.draw(5, [A]);
    await book.flush();
    book.discard();
    await vi.advanceTimersByTimeAsync(60000);
    expect(server.requests).toHaveLength(1);
    expect(book.isStuck).toBe(false);
  });

  it('on closing the tab, sends the unsaved pages and the ones whose save is on its way', async () => {
    const { book, show, server } = setUp();
    show(5, 6);
    server.hold();
    book.draw(5, [A]);
    book.flush();
    await vi.advanceTimersByTimeAsync(0);
    book.draw(6, [B]);
    book.saveOnUnload();
    const [saves] = server.api.saveDrawingsOnUnload.mock.calls[0];
    expect(saves.map(({ data }) => [data.pageNumber, data.strokes])).toEqual([[6, [B]], [5, [A]]]);
  });

  it('on leaving the reader, saves once more and says which page was lost', async () => {
    const { book, show, server } = setUp();
    show(5);
    server.failWith = new Error('offline');
    book.draw(5, [A]);
    const lost = vi.fn();
    book.leave(lost);
    await vi.advanceTimersByTimeAsync(60000);
    expect(server.requests).toHaveLength(1);
    expect(lost).toHaveBeenCalledWith(5, server.failWith);
  });
});
