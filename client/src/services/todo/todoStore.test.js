import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_TODOS } from './limits';
import { localBackend } from './localBackend';
import { TodoStore, todoStoreFor } from './todoStore';

const settled = () => new Promise((resolve) => { setTimeout(resolve, 0); });
const texts = (store) => store.getSnapshot().items.map(({ text, done }) => (done ? `(${text})` : text)).join(' ');
const open = async (...words) => {
  const store = new TodoStore(localBackend);
  store.activate();
  for (const word of words) await store.add(word);
  return store;
};
const idOf = (store, text) => store.getSnapshot().items.find((item) => item.text === text)._id;

describe('the to-do list of a visitor', () => {
  beforeEach(() => localStorage.clear());

  it('adds, changes, orders and removes, and keeps it in this browser', async () => {
    const store = await open('a', 'b', 'c');
    await store.update(idOf(store, 'b'), { done: true });
    const [a, b, c] = store.getSnapshot().items.map(({ _id }) => _id);
    await store.reorder([c, a, b]);
    expect(texts(store)).toBe('c a (b)');
    await store.remove(a);
    expect(texts(store)).toBe('c (b)');
    const reopened = new TodoStore(localBackend);
    await reopened.retry();
    expect(texts(reopened)).toBe('c (b)');
  });

  it('puts back what was cleared, where it was', async () => {
    const store = await open('a', 'b', 'c');
    await store.update(idOf(store, 'a'), { done: true });
    await store.update(idOf(store, 'c'), { done: true });
    const { removed } = await store.clearCompleted();
    expect(texts(store)).toBe('b');
    await store.restore(removed);
    expect(texts(store)).toBe('(a) b (c)');
  });

  it('keeps the key of a row for life, and finds an item by the id it had before the backend answered', async () => {
    const store = await open();
    const adding = store.add('  new  ');
    const [{ _id: madeUp, key, text }] = store.getSnapshot().items;
    expect(text).toBe('new');
    store.update(madeUp, { done: true }); // while it is still being added
    await adding;
    await settled();
    const [item] = store.getSnapshot().items;
    expect(item).toMatchObject({ key, text: 'new', done: true });
    expect(item._id).not.toBe(madeUp);
  });

  it('refuses what the server would refuse', async () => {
    const store = await open();
    await expect(store.add('   ')).rejects.toMatchObject({ code: 'TEXT' });
    await expect(store.add('x'.repeat(201))).rejects.toMatchObject({ code: 'TEXT' });
    await expect(localBackend.reorder(['nobody'])).rejects.toMatchObject({ code: 'STALE' });
    const full = Array.from({ length: MAX_TODOS }, (_, order) => ({ _id: `${order}`, text: 'x', done: false, order }));
    localStorage.setItem('guestTodos', JSON.stringify(full));
    await expect(store.add('one more')).rejects.toMatchObject({ code: 'TODO_LIMIT' });
  });

  it('follows another tab', async () => {
    const store = await open('a');
    localStorage.setItem('guestTodos', JSON.stringify([{ _id: 'x', text: 'from there', order: 0 }]));
    window.dispatchEvent(new StorageEvent('storage', { key: 'guestTodos' }));
    await settled();
    expect(texts(store)).toBe('from there');
  });

  it('is dropped when the owner changes', () => {
    const guest = todoStoreFor('guest', localBackend);
    expect(todoStoreFor('guest', localBackend)).toBe(guest);
    todoStoreFor('user:1', localBackend);
    expect(todoStoreFor('guest', localBackend)).not.toBe(guest);
  });
});
