import { listen } from '../../utils/listen';
import { storage } from '../../utils/safeStorage';
import { MAX_TODO_TEXT, MAX_TODOS } from './limits';

const KEY = 'guestTodos';

const fail = (code) => Object.assign(new Error(code), { code });

// 24 hex digits, like the ids of the server's database: 8 of seconds, then 16 random ones.
const newId = () => {
  const seconds = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return seconds + Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
};
const isId = (id) => /^[0-9a-f]{24}$/.test(id ?? '');

const isItem = (item) => typeof item?._id === 'string' && typeof item.text === 'string';

const read = () => {
  const saved = storage.getJSON(KEY);
  if (!Array.isArray(saved)) return [];
  return saved.filter(isItem)
    .map((item) => ({ ...item, done: item.done === true, order: Number.isFinite(item.order) ? item.order : 0 }))
    .sort((a, b) => a.order - b.order);
};
const write = (items) => {
  if (!storage.setJSON(KEY, items)) throw fail('STORAGE');
  return items;
};
const renumber = (items) => items.map((item, order) => (item.order === order ? item : { ...item, order }));

// Trimmed, and 1 to 200 characters: the server's own rule.
const cleanText = (text) => {
  const clean = typeof text === 'string' ? text.trim() : '';
  if (!clean || clean.length > MAX_TODO_TEXT) throw fail('TEXT');
  return clean;
};
const newItem = ({ _id = newId(), text, done = false, order = 0 }) => {
  const now = new Date().toISOString();
  return { _id, text: cleanText(text), done, order, createdAt: now, updatedAt: now };
};

// A visitor's list, in this browser's localStorage. It answers what serverBackend.js answers (the interface is
// described there), so that the list and its store never ask whether anyone is signed in.
export const localBackend = {
  async list() {
    return read();
  },

  async add(text) {
    const items = read();
    if (items.length >= MAX_TODOS) throw fail('TODO_LIMIT');
    const item = newItem({ text, order: (items.at(-1)?.order ?? -1) + 1 });
    write([...items, item]);
    return item;
  },

  async update(id, patch) {
    const items = read();
    const at = items.findIndex(({ _id }) => _id === id);
    if (at < 0) throw fail('NOT_FOUND');
    const next = { ...items[at], updatedAt: new Date().toISOString() };
    if (patch.text !== undefined) next.text = cleanText(patch.text);
    if (patch.done !== undefined) next.done = patch.done === true;
    write(items.map((item, i) => (i === at ? next : item)));
    return next;
  },

  async remove(id) {
    const items = read();
    const kept = items.filter(({ _id }) => _id !== id);
    if (kept.length === items.length) throw fail('NOT_FOUND');
    write(kept);
    return { _id: id };
  },

  async reorder(ids) {
    const items = read();
    const byId = new Map(items.map((item) => [item._id, item]));
    const isWholeList = ids.length === items.length && new Set(ids).size === ids.length && ids.every((id) => byId.has(id));
    if (!isWholeList) throw fail('STALE');
    return write(renumber(ids.map((id) => byId.get(id))));
  },

  async clearCompleted() {
    const items = read();
    const removed = items.map(({ _id, text, done }, index) => ({ _id, text, done, index })).filter(({ done }) => done);
    const data = write(items.filter(({ done }) => !done));
    return { data, removed };
  },

  async restore(entries) {
    const items = read();
    if (items.length + entries.length > MAX_TODOS) throw fail('TODO_LIMIT');
    // An item keeps its old id when that is free, so it is the same item (and not one with an id that the store made
    // up while its adding was still on the way).
    const taken = new Set(items.map(({ _id }) => _id));
    const restored = entries.map(({ _id, text, done, index }) => {
      const item = newItem({ _id: isId(_id) && !taken.has(_id) ? _id : newId(), text, done: done === true });
      taken.add(item._id);
      return { index, item };
    });
    const list = [...items];
    [...restored].sort((a, b) => a.index - b.index)
      .forEach(({ index, item }) => list.splice(Math.min(index, list.length), 0, item));
    const data = write(renumber(list));
    const byId = new Map(data.map((item) => [item._id, item]));
    return { data, created: restored.map(({ item }) => byId.get(item._id)) };
  },

  // Another tab of this browser changed the list, or cleared everything (`key` null).
  subscribe(onChange) {
    return listen(window, { storage: ({ key }) => { if (key === KEY || key === null) onChange(); } });
  },
};
