import { FiBookmark, FiMapPin, FiTrash2 } from 'react-icons/fi';

// A reader's own words inside a sentence, in Unicode isolates (FSI…PDI), so an English name in Arabic
// text (or the reverse) can't drag the quotes and brackets around it into the wrong order.
const isolate = (text) => `\u2068${text}\u2069`;

const TEXT = {
  move: ({ label, pageNumber }, page, { t, fmtNum }) => ({
    icon: FiMapPin,
    title: t('library.bookmarks.changeTitle'),
    message: label
      ? t('library.bookmarks.changeMessage', { label: isolate(label), from: fmtNum(pageNumber), to: fmtNum(page) })
      : t('library.bookmarks.changeMessageUnnamed', { from: fmtNum(pageNumber), to: fmtNum(page) }),
    confirmText: t('library.bookmarks.change'),
    isDanger: false,
  }),
  // An unnamed bookmark onto a page that has one already.
  replace: (_bookmark, page, { t, fmtNum }) => ({
    icon: FiBookmark,
    title: t('library.bookmarks.replaceTitle'),
    message: t('library.bookmarks.replaceMessageUnnamed', { n: fmtNum(page) }),
    confirmText: t('library.bookmarks.replace'),
    isDanger: true,
  }),
  remove: ({ label, pageNumber }, _page, { t, fmtNum }) => ({
    icon: FiTrash2,
    title: t('library.bookmarks.removeTitle'),
    message: label
      ? t('library.bookmarks.removeMessage', { n: fmtNum(pageNumber), label: isolate(label) })
      : t('library.bookmarks.removeMessageUnnamed', { n: fmtNum(pageNumber) }),
    confirmText: t('library.bookmarks.remove'),
    isDanger: true,
  }),
};

// What the confirm dialog says before a bookmark is moved, replaced or removed.
export const confirmText = ({ kind, bookmark, page }, words) => TEXT[kind](bookmark, page, words);
