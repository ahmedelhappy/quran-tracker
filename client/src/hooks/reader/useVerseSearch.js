import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { clearRecentPages, restoreRecentPages } from '../../services/recentPages';
import { keyOfOrd } from '../../utils/verseIndex';
import { useToast } from '../useToast';

// Every hit by verse, for the look-up made for each word while a page is drawn.
const hitsByVerse = (occurrences) => {
  const byVerse = new Map();
  occurrences.forEach(({ ord, from, to }, index) => {
    const key = keyOfOrd(ord);
    if (!byVerse.has(key)) byVerse.set(key, []);
    byVerse.get(key).push({ from, to, index });
  });
  return byVerse;
};

// Finding words in the Quran: the box (VerseSearch), and once a result is picked, the bar that
// steps through every place they occur (SearchFindBar).
//
//   find   { query, occurrences: [{ ord, from, to }] in mushaf order, index }. Word positions, so
//          that the hits tint exact glyphs. It is kept here, not in the box, so it survives page
//          turns, and it is never saved anywhere.
//   pickVerse(verseKey)   as a plain click does, turning to its page first when it has to
export function useVerseSearch({ findBarRef, goToPage, pickVerse }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [wasOpened, setWasOpened] = useState(false); // from then on the box is kept, with its index
  const [query, setQuery] = useState('');
  const [find, setFind] = useState(null);
  const openerRef = useRef(null);

  // Focus goes back where it came from, or to the find bar while one is up.
  const returnFocus = (toBar) => requestAnimationFrame(() => {
    const el = toBar ? findBarRef.current : openerRef.current;
    if (el?.isConnected && el !== document.body) el.focus({ preventScroll: true });
  });

  // While the bar is up the box opens on its query, to change it; otherwise on the recent pages, so
  // that "/", arrow down, Enter goes back to the last page read. `fresh` always opens it empty.
  const open = ({ fresh = false } = {}) => {
    if (isOpen) return;
    openerRef.current = document.activeElement;
    if (fresh || !find) setQuery('');
    setWasOpened(true);
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
    returnFocus(find != null);
  };
  // Done with the search: the bar goes, and the tint of every hit with it.
  const end = () => {
    setFind(null);
    returnFocus(false);
  };
  const leaveFor = (go) => {
    setIsOpen(false);
    end();
    go();
  };

  const takesFocusRef = useRef(false);
  useEffect(() => {
    if (!find || !takesFocusRef.current) return;
    takesFocusRef.current = false;
    findBarRef.current?.focus({ preventScroll: true });
  }, [find, findBarRef]);

  const show = (next) => {
    setFind(next);
    pickVerse(keyOfOrd(next.occurrences[next.index].ord));
  };

  const occurrences = find?.occurrences;
  const index = find?.index;
  const hits = useMemo(() => (occurrences ? hitsByVerse(occurrences) : null), [occurrences]);
  const hitFor = useMemo(() => hits && ((verseKey, position) => {
    const hit = hits.get(verseKey)?.find(({ from, to }) => position >= from && position <= to);
    if (!hit) return null;
    return hit.index === index ? 'current' : 'hit';
  }), [hits, index]);
  const current = occurrences?.[index];

  return {
    isOpen, wasOpened, query, setQuery, find, open, close, end, hitFor,
    // Changes with the occurrence being looked at.
    currentHit: current ? `${current.ord}:${current.from}:${index}` : null,
    // In mushaf order, around the ends as a browser's find does.
    step: (dir) => {
      const count = find.occurrences.length;
      show({ ...find, index: (find.index + dir + count) % count });
    },
    // What can be picked in the box: a verse with the words, a place named outright, a recent page.
    pickOccurrence: (next) => {
      setIsOpen(false);
      takesFocusRef.current = true;
      show(next);
    },
    // (`jump`: see utils/quranSearchQuery.js. A verse, a surah, or something with a page.)
    jump: ({ page, surahNumber, ayahNumber = 1 }) =>
      leaveFor(() => (surahNumber ? pickVerse(`${surahNumber}:${ayahNumber}`) : goToPage(page))),
    pickRecent: ({ page }) => leaveFor(() => goToPage(page)),
    clearRecent: () => {
      const cleared = clearRecentPages();
      if (!cleared.length) return;
      showToast(t('library.recent.cleared'), 'info', {
        action: { label: t('library.recent.undo'), onClick: () => restoreRecentPages(cleared) },
      });
    },
  };
}
