import { FiBookmark, FiMapPin, FiTrash2 } from 'react-icons/fi';

// A reader's own words inside a sentence, in Unicode isolates (FSI…PDI), so an English name in Arabic
// text (or the reverse) can't drag the quotes and brackets around it into the wrong order.
const isolate = (text) => `\u2068${text}\u2069`;

const TEXT = {
  move: ({ label, pageNumber }, page, t) => ({
    icon: FiMapPin,
    title: t('library.bookmarks.changeTitle'),
    message: label
      ? t('library.bookmarks.changeMessage', { label: isolate(label), from: pageNumber, to: page })
      : t('library.bookmarks.changeMessageUnnamed', { from: pageNumber, to: page }),
    confirmText: t('library.bookmarks.change'),
    isDanger: false,
  }),
  // An unnamed bookmark onto a page that has one already.
  replace: (_bookmark, page, t) => ({
    icon: FiBookmark,
    title: t('library.bookmarks.replaceTitle'),
    message: t('library.bookmarks.replaceMessageUnnamed', { n: page }),
    confirmText: t('library.bookmarks.replace'),
    isDanger: true,
  }),
  remove: ({ label, pageNumber }, _page, t) => ({
    icon: FiTrash2,
    title: t('library.bookmarks.removeTitle'),
    message: label
      ? t('library.bookmarks.removeMessage', { n: pageNumber, label: isolate(label) })
      : t('library.bookmarks.removeMessageUnnamed', { n: pageNumber }),
    confirmText: t('library.bookmarks.remove'),
    isDanger: true,
  }),
};

// What the confirm dialog says before a bookmark is moved, replaced or removed.
export const confirmText = ({ kind, bookmark, page }, t) => TEXT[kind](bookmark, page, t);
