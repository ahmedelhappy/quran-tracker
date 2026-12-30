import { listen } from '../utils/listen';
import { cleanRecent, recentKeyOf, sharesPage } from '../utils/recentPages';
import { storage } from '../utils/safeStorage';

const KEY = 'recentPages';

// The pages the reader recently READ: one list, kept in this browser.
//
// In localStorage rather than in the account: the Library is public, so this works signed out, and it is the same in every
// tab. It does not follow the reader to another device: it is a convenience, not a record. WHAT counts as read is for the
// reader to say (hooks/useRecentPageTracker.js); the shape of an entry and its rules are in utils/recentPages.js.
const read = () => cleanRecent(storage.getJSON(KEY));

let shown = read();
const listeners = new Set();
let stopFollowing = null;
const show = (list) => {
  shown = list;
  listeners.forEach((listener) => listener());
};

// Storage full or blocked: the list still works in this tab.
const write = (list) => {
  if (list.length) storage.setJSON(KEY, list);
  else storage.remove(KEY);
  show(list);
};

export const getRecentPages = () => shown;

export const subscribeRecentPages = (listener) => {
  // Another tab changed the list, or cleared everything (`key` null).
  stopFollowing ??= listen(window, { storage: ({ key }) => { if (key === KEY || key === null) show(read()); } });
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    stopFollowing?.();
    stopFollowing = null;
  };
};

// Every change starts from what is in storage NOW, not from this tab's copy, so two tabs read in at the same time don't undo
// each other's entries.
export const recordRecentPage = (pages, page, at = Date.now()) => {
  const entry = { pages: [...pages], page, at };
  write(cleanRecent([entry, ...read().filter((older) => !sharesPage(older, entry))]));
};

export const removeRecentPage = (key) => write(read().filter((entry) => recentKeyOf(entry) !== key));

// Answers what was cleared, for an Undo.
export const clearRecentPages = () => {
  const cleared = read();
  write([]);
  return cleared;
};

// The Undo. What was read since stays too, and wins where the two share a page.
export const restoreRecentPages = (entries) => write(cleanRecent([...read(), ...entries]));
