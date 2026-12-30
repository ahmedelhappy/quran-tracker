import { describe, expect, it, vi } from 'vitest';
import { OptimisticList } from './optimisticList';

// A backend whose answers come when the test says so.
const backend = () => {
  const waiting = [];
  return {
    ask: () => new Promise((resolve, reject) => { waiting.push({ resolve, reject }); }),
    answer: async (reply) => { waiting.shift().resolve(reply); await vi.waitFor(() => {}); },
    refuse: async () => { waiting.shift().reject(new Error('no')); await vi.waitFor(() => {}); },
    get asked() { return waiting.length; },
  };
};
const adds = (word, server) => ({ apply: (list) => [...list, word], send: server.ask, commit: (list, reply) => [...list, reply] });
const open = async (words = []) => {
  const server = backend();
  const list = new OptimisticList(server.ask);
  list.reload();
  await server.answer(words);
  return { list, server };
};
const shown = (list) => list.getSnapshot().items.join(' ');

describe('OptimisticList', () => {
  it('shows a change at once, and what the backend made of it when it answers', async () => {
    const { list, server } = await open(['a']);
    const done = list.run(adds('b', server));
    expect(shown(list)).toBe('a b');
    await server.answer('B');
    expect(shown(list)).toBe('a B');
    await expect(done).resolves.toBe('B');
  });

  it('sends one at a time, and takes back exactly the change that failed', async () => {
    const { list, server } = await open(['a']);
    const failed = list.run(adds('b', server)).catch(() => 'refused');
    list.run(adds('c', server));
    expect(shown(list)).toBe('a b c');
    expect(server.asked).toBe(1);
    await server.refuse();
    expect(shown(list)).toBe('a c');
    await expect(failed).resolves.toBe('refused');
    await server.answer('c');
    // Then it reads the list again, in case it changed elsewhere.
    expect(server.asked).toBe(1);
    await server.answer(['a', 'c', 'd']);
    expect(shown(list)).toBe('a c d');
  });

  it('sends only the last of the orders that are waiting, and answers all who asked', async () => {
    const { list, server } = await open(['a', 'b', 'c']);
    const send = vi.fn(server.ask);
    const order = (letters) => list.run({ isLatestOnly: true, apply: () => [...letters], send, commit: (_, reply) => reply });
    const asked = [order('bac'), order('bca'), order('cba')];
    expect(shown(list)).toBe('c b a');
    await server.answer(['b', 'a', 'c']);
    await server.answer(['c', 'b', 'a']);
    expect(send).toHaveBeenCalledTimes(2);
    await expect(Promise.all(asked)).resolves.toHaveLength(3);
  });

  it('tells a first read that failed from a later one', async () => {
    const server = backend();
    const list = new OptimisticList(server.ask);
    list.reload().catch(() => {});
    expect(list.getSnapshot().status).toBe('loading');
    await server.refuse();
    expect(list.getSnapshot().status).toBe('error');
    list.reload();
    await server.answer(['a']);
    expect(list.getSnapshot()).toEqual({ items: ['a'], status: 'ready' });
    list.reload().catch(() => {});
    await server.refuse();
    expect(list.getSnapshot()).toEqual({ items: ['a'], status: 'ready' });
  });
});
