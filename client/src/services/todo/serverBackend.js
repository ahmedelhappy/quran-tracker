import { listen } from '../../utils/listen';
import { todosAPI } from '../api';

const calls = {
  list: async () => (await todosAPI.list()).data.data,
  add: async (text) => (await todosAPI.add(text)).data.data,
  update: async (id, patch) => (await todosAPI.update(id, patch)).data.data,
  remove: async (id) => (await todosAPI.remove(id)).data.data,
  reorder: async (ids) => (await todosAPI.reorder(ids)).data.data,
  clearCompleted: async () => {
    const { data, removed } = (await todosAPI.clearCompleted()).data;
    return { data, removed };
  },
  restore: async (entries) => {
    const { data, created } = (await todosAPI.restore(entries.map(({ text, done, index }) => ({ text, done, index })))).data;
    return { data, created };
  },
};

// The server's reason for a refusal, where the local list has it too: on the error itself.
const withCode = (call) => async (...args) => {
  try {
    return await call(...args);
  } catch (error) {
    throw Object.assign(error, { code: error.response?.data?.code ?? error.code });
  }
};

// The to-do list of an account, the same on every device. A visitor's is in localBackend.js, with ONE interface, so that
// the list and its store (todoStore.js) never ask whether anyone is signed in:
//
//   list()              the items, in order
//   add(text)           the new item, at the end
//   update(id, patch)   the item ({ text?, done? })
//   remove(id)          { _id }
//   reorder(ids)        the items in that order (`ids`: the WHOLE list)
//   clearCompleted()    { data: the items kept, removed: [{ _id, text, done, index }] }
//   restore(entries)    { data: the items, created }, for entries of { _id?, text, done, index }
//   subscribe(onChange) the list may have been changed elsewhere; answers a function that stops it
//
// An item is { _id, text, done, order, createdAt, updatedAt } in both, so that a visitor's list can one day be taken
// into an account as it is. An error has a `code` for the page to translate: 'TODO_LIMIT' when the list is full.
export const serverBackend = {
  ...Object.fromEntries(Object.entries(calls).map(([name, call]) => [name, withCode(call)])),
  // By another device: the list is read again when this tab comes back into view.
  subscribe(onChange) {
    return listen(document, { visibilitychange: () => { if (document.visibilityState === 'visible') onChange(); } });
  },
};
