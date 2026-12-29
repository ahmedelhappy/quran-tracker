import { useState } from 'react';

// The self-test. 'hide' blurs every word, and the reader uncovers the page in reading order;
// 'cover' shows the text and blurs a window under the pointer; 'off' is ordinary reading.
//
// How far 'hide' has got is one number a page: the index of the last word uncovered (see
// utils/pageOrder.js), -1 for none. What is uncovered is therefore always the beginning of the
// page. The two halves of a spread have a number each, so a verse that crosses from one to the
// other is uncovered on both.
export function useSelfTest({ pageOrders, currentPage, onUse, onHideVerse }) {
  const [style, setStyle] = useState('off');
  const [marks, setMarks] = useState({}); // page → index of the last word uncovered
  const [marksFor, setMarksFor] = useState(currentPage);
  if (marksFor !== currentPage) { // a new page starts covered
    setMarksFor(currentPage);
    setMarks({});
  }

  // A word sits on one page only.
  const findWord = (verseKey, position) => {
    for (const [page, order] of pageOrders) {
      const index = order.indexOf.get(`${verseKey}:${position}`);
      if (index != null) return { page, index };
    }
    return null;
  };
  // Sets the mark of every page this verse has words on, as `markOf` answers from the verse's
  // first and last word there; undefined leaves a page alone.
  const markVerse = (verseKey, markOf) => setMarks((prev) => {
    const next = { ...prev };
    for (const [page, order] of pageOrders) {
      const range = order.verseRanges.get(verseKey);
      const mark = range && markOf(range, prev[page] ?? -1);
      if (mark !== undefined) next[page] = mark;
    }
    return next;
  });

  return {
    style,
    concealing: style === 'off' ? null : style,
    started: Object.values(marks).some((mark) => mark >= 0),
    // Switching style starts a clean test.
    setStyle: (next) => { setStyle(next); setMarks({}); },

    isConcealed: (verseKey, position) => {
      const word = style === 'hide' && findWord(verseKey, position);
      return !!word && word.index > (marks[word.page] ?? -1);
    },
    revealVerse: (verseKey) => {
      onUse();
      markVerse(verseKey, ({ last }, mark) => (last > mark ? last : undefined));
    },
    // Covers this verse again, and everything after it.
    hideVerse: (verseKey) => {
      markVerse(verseKey, ({ first }) => first - 1);
      onHideVerse(verseKey);
    },
    // Dragging uncovers as far as the furthest word it has shown, so nothing seen is covered
    // again on release.
    revealThrough: (verseKey, position) => {
      const word = findWord(verseKey, position);
      if (word) setMarks((prev) => (word.index > (prev[word.page] ?? -1) ? { ...prev, [word.page]: word.index } : prev));
    },
    revealAll: () => setMarks(Object.fromEntries([...pageOrders].map(([page, order]) => [page, order.total - 1]))),
    hideAll: () => setMarks({}),
  };
}
