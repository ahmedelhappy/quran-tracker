import { OptimisticList } from './optimisticList';

const byOrder = (a, b) => a.order - b.order;

const keysOf = (list) => new Map(list.map(({ _id, key }) => [_id, key]));
// The backend's items, each with the key it had here already; a new one goes by its own id.
const withKeys = (list, keys) => list.map((item) => ({ ...item, key: keys.get(item._id) ?? item._id }));

// Entries ({ index, item }) at their places, the lowest first.
const insertAt = (list, entries) => {
  const next = [...list];
  [...entries].sort((a, b) => a.index - b.index)
    .forEach(({ index, item }) => next.splice(Math.min(index, next.length), 0, item));
  return next;
};

// The to-do list of ONE owner (an account, or this browser's guest), kept outside React, so that the Library's panel
// and the Dashboard's card show the same list, and a page that is come back to shows it at once instead of loading it
// again. Changes show at once, and a failed one is taken back (optimisticList.js). `backend` is where it is kept:
// serverBackend.js or localBackend.js.
//
// An item added here has a made-up id until the backend gives it a real one. Changes queued in between still name the
// made-up one, and #idOf finds the real one when their turn comes. The rows on screen go by `key`, which an item keeps
// for life (its first id), so React never replaces a row, and loses its focus, when the real id arrives.
export class TodoStore {
  #backend;
  #list;
  #realIds = new Map();
  #madeUp = 0;

  constructor(backend) {
    this.#backend = backend;
    this.#list = new OptimisticList(async (known) => withKeys([...await backend.list()].sort(byOrder), keysOf(known)));
    this.getSnapshot = this.#list.getSnapshot;
    this.subscribe = this.#list.subscribe;
  }

  // Called while a list is on screen: reads it (again), and follows changes made elsewhere: in another tab or, signed in,
  // on another device, when this tab comes back into view.
  activate() {
    const refresh = () => { this.#list.reload().catch(() => {}); };
    if (!this.#list.isReading) refresh();
    return this.#backend.subscribe(() => { if (!this.#list.isBusy) refresh(); });
  }

  retry() {
    return this.#list.reload();
  }

  add(text) {
    const key = this.#newKey();
    return this.#list.run({
      apply: (list) => [...list, this.#pending(key, { text: text.trim(), done: false })],
      send: () => this.#backend.add(text),
      commit: (list, item) => {
        this.#realIds.set(key, item._id);
        return [...list, { ...item, key }];
      },
    });
  }

  update(id, patch) {
    return this.#list.run({
      apply: (list) => list.map((item) => (this.#is(item, id) ? { ...item, ...patch } : item)),
      send: () => this.#backend.update(this.#idOf(id), patch),
      commit: (list, saved) => list.map((item) => (item._id === saved._id ? { ...saved, key: item.key } : item)),
    });
  }

  remove(id) {
    const without = (list) => list.filter((item) => !this.#is(item, id));
    return this.#list.run({ apply: without, send: () => this.#backend.remove(this.#idOf(id)), commit: without });
  }

  // `ids`: the whole list in its new order, as shown.
  reorder(ids) {
    return this.#list.run({
      isLatestOnly: true,
      apply: (list) => this.#arrange(list, ids),
      send: (list) => this.#backend.reorder(this.#arrange(list, ids).map(({ _id }) => _id)),
      commit: (list, saved) => withKeys(saved, keysOf(list)),
    });
  }

  // Answers the backend's { data, removed }: `removed` is what an Undo puts back.
  clearCompleted() {
    return this.#list.run({
      apply: (list) => list.filter(({ done }) => !done),
      send: () => this.#backend.clearCompleted(),
      commit: (list, { data }) => withKeys(data, keysOf(list)),
    });
  }

  // The Undo of a removal or of a clearing: entries of { _id, text, done, index }.
  restore(entries) {
    const keys = entries.map(() => this.#newKey());
    const pending = entries.map(({ index, text, done }, i) => ({
      index, item: this.#pending(keys[i], { text, done: done === true }),
    }));
    return this.#list.run({
      apply: (list) => insertAt(list, pending),
      send: () => this.#backend.restore(entries),
      commit: (list, { data, created }) => {
        const known = keysOf(list);
        created.forEach(({ _id }, i) => {
          this.#realIds.set(keys[i], _id);
          known.set(_id, keys[i]);
        });
        return withKeys(data, known);
      },
    });
  }

  #newKey() {
    this.#madeUp += 1;
    return `tmp-${this.#madeUp}`;
  }

  #pending(key, { text, done }) {
    return { _id: key, key, text, done, order: Infinity, pending: true };
  }

  #idOf(id) {
    return this.#realIds.get(id) ?? id;
  }

  #is(item, id) {
    return item._id === this.#idOf(id);
  }

  // The items that `ids` names, in its order; any other (one that another change added meanwhile) stays behind them.
  #arrange(list, ids) {
    const place = new Map(ids.map((id, i) => [this.#idOf(id), i]));
    const isNamed = ({ _id }) => place.has(_id);
    return [
      ...list.filter(isNamed).sort((a, b) => place.get(a._id) - place.get(b._id)),
      ...list.filter((item) => !isNamed(item)),
    ];
  }
}

const stores = new Map();

// The store of an owner: 'guest', or 'user:<id>'. Another owner (signing in or out) drops the one before, so no list
// outlives its account on this page.
export const todoStoreFor = (owner, backend) => {
  if (!stores.has(owner)) {
    stores.clear();
    stores.set(owner, new TodoStore(backend));
  }
  return stores.get(owner);
};
