import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { clampPage, pageFromInput, TOTAL_PAGES } from '../../utils/readerNav';
import { storage } from '../../utils/safeStorage';
import { useLatest } from '../useLatest';
import { useStored } from '../useStored';

const isOdd = (n) => n % 2 === 1;

const lastOpenedPage = () => {
  const page = Number(storage.get('lastMushafPage'));
  return page >= 1 && page <= TOTAL_PAGES ? page : null;
};

// Where the reader is: the page in the address, one page or a spread, and turning.
export function useReaderPages({ isWide }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = clampPage(searchParams.get('page') ?? 1);
  // Only the page changes; the rest of the address stays. (Dropping it lost the ?tour=1 that
  // Settings sends the reader here with, and the tour never started.)
  //
  // react-router's setter is a new function after every change of the address. Whatever depends on
  // it would run again at every turn, as asking the server for the memorized pages did.
  const setParamsRef = useLatest(setSearchParams);
  const showPage = useCallback((page) => {
    const params = new URLSearchParams(window.location.search);
    params.set('page', page);
    setParamsRef.current(params, { replace: true });
  }, [setParamsRef]);

  // A two-page spread needs width, so it is only honoured on large screens. It is anchored to
  // its right-hand page, which is the odd one.
  const [view, setView] = useStored('mushafView', (text) => (text === 'double' ? 'double' : 'single'));
  const twoPage = view === 'double' && isWide;
  const visiblePages = useMemo(() => {
    if (!twoPage) return [currentPage];
    const right = isOdd(currentPage) ? currentPage : currentPage - 1;
    return right < TOTAL_PAGES ? [right, right + 1] : [right];
  }, [twoPage, currentPage]);

  // ── Which page a bare /library opens. A page in the address always wins (dashboard links,
  // bookmarks). Then the LAST PAGE THE READER HAD OPEN, so that reopening the Library is like
  // picking the mushaf up where it was put down. Then the first page not memorized yet, or page
  // 1: the caller says which with landOn(), once it knows. Nothing is loaded until that is
  // settled, so page 1 never flashes by on the way.
  const [landed, setLanded] = useState(() => searchParams.has('page'));
  const landedRef = useRef(landed);
  const landOn = useCallback((page) => {
    if (landedRef.current) return;
    landedRef.current = true;
    showPage(page);
    setLanded(true);
  }, [showPage]);
  // Read at the first render, before anything can write it.
  const [openedLast] = useState(lastOpenedPage);
  useEffect(() => { if (openedLast) landOn(openedLast); }, [openedLast, landOn]);
  useEffect(() => { if (landed) storage.set('lastMushafPage', String(currentPage)); }, [currentPage, landed]);

  // ── Turning. The router re-renders in a transition, so on a busy device several key presses
  // can land before currentPage catches up, and a handler from an earlier render still sees an
  // older page. Stepping from either lost presses. So a turn steps from the page last ASKED for
  // until it is on screen, else from the page on screen. The layout effect runs in the same task
  // as the commit, so no input can slip in between.
  const shownRef = useRef(currentPage);
  const askedRef = useRef(null);
  useLayoutEffect(() => {
    shownRef.current = currentPage;
    if (askedRef.current === currentPage) askedRef.current = null;
  }, [currentPage]);

  const [turnDir, setTurnDir] = useState('fwd'); // which way the last turn went, for its animation
  // Answers whether it turned at all.
  const goToPage = useCallback((n) => {
    let page = clampPage(n);
    if (twoPage && !isOdd(page)) page -= 1;
    const from = askedRef.current ?? shownRef.current;
    if (page === from) return false;
    setTurnDir(page > from ? 'fwd' : 'back');
    askedRef.current = page === shownRef.current ? null : page;
    showPage(page);
    return true;
  }, [twoPage, showPage]);

  // For a right-to-left book: "next" is always the higher page, whatever the interface language.
  const pageStep = twoPage ? 2 : 1;
  const goNext = useCallback(() => goToPage((askedRef.current ?? shownRef.current) + pageStep), [goToPage, pageStep]);
  const goPrev = useCallback(() => goToPage((askedRef.current ?? shownRef.current) - pageStep), [goToPage, pageStep]);

  const setViewMode = (mode) => {
    setView(mode);
    // Onto the odd page, so the new spread pairs correctly.
    if (mode === 'double' && isWide && !isOdd(currentPage)) showPage(currentPage - 1);
  };

  // The half of a spread the reader last used: marks and bookmarks go there. A turn starts again
  // from the right-hand page.
  const [used, setUsed] = useState({ of: null, page: null });
  const activePage = twoPage && used.of === visiblePages ? used.page : visiblePages[0];
  const setActivePage = (page) => setUsed({ of: visiblePages, page });

  // ── The go-to field. It follows the page; adjusted during render rather than in an effect, so
  // a turn doesn't spend a second commit on it.
  const [pageInput, setPageInput] = useState(String(currentPage));
  const [inputFor, setInputFor] = useState(currentPage);
  if (inputFor !== currentPage) {
    setInputFor(currentPage);
    setPageInput(String(currentPage));
  }
  // A whole page number goes there; anything else (empty, 0, 605, 12.5) puts the page back.
  const commitPageInput = () => {
    const page = pageFromInput(pageInput);
    if (page == null) setPageInput(String(currentPage));
    else goToPage(page);
  };

  const maxPage = twoPage ? TOTAL_PAGES - 1 : TOTAL_PAGES;
  return {
    currentPage, visiblePages, view, setViewMode, twoPage, pageStep,
    maxPage, atLast: currentPage >= maxPage, atFirst: currentPage <= 1,
    landed, landOn, goToPage, goNext, goPrev, turnDir, activePage, setActivePage,
    pageInput, setPageInput, commitPageInput,
  };
}
