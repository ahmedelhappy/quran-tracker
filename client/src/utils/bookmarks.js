import { TOTAL_PAGES } from '../data/quran';
// Bookmarks as the reader keeps them: several per page, as long as their names differ
// ({ _id, pageNumber, label }, label '' for an unnamed one).

// The server's order: by page, then by name (unnamed first).
const compare = (a, b) => {
  if (a.pageNumber !== b.pageNumber) return a.pageNumber - b.pageNumber;
  if (a.label === b.label) return 0;
  return a.label < b.label ? -1 : 1;
};
export const inOrder = (bookmarks) => [...bookmarks].sort(compare);

// One the reader can draw: anything else in the server's list would crash the list, its sort or the
// page ribbon, which are drawn above any error boundary of their own.
export const isUsable = (b) => b != null && typeof b === 'object'
  && typeof b._id === 'string'
  && Number.isInteger(b.pageNumber) && b.pageNumber >= 1 && b.pageNumber <= TOTAL_PAGES
  && (b.label == null || typeof b.label === 'string');

// The bookmark in a reply to an add, a rename or a move. A reply without one throws, so that the caller
// takes its change back and says so rather than putting `undefined` into the list.
export const bookmarkFrom = (res) => {
  const bookmark = res.data?.data;
  if (!isUsable(bookmark)) throw new Error('Unexpected bookmark reply');
  return bookmark;
};

// The unnamed bookmark on a page, other than `except`: two would both read "Page N", so a page has room
// for one.
export const unnamedOn = (bookmarks, page, except) =>
  bookmarks.find((b) => b.pageNumber === page && !b.label && b._id !== except?._id);
