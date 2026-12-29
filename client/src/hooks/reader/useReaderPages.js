import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { clampPage, pageFromInput, TOTAL_PAGES } from '../../utils/readerNav';
import { storage } from '../../utils/safeStorage';
import { useLatest } from '../useLatest';
import { useStored } from '../useStored';

const isOdd = (n) => n % 2 === 1;

const lastOpenedPage = () => pageFromInput(storage.get('lastMushafPage'));
const addressParams = () => new URLSearchParams(window.location.search);

// Where the reader is: the page in the address, one page or a spread, and turning.
export function useReaderPages({ isWide }) {
  const [searchParams, setSearchParams] = useSearchParams();
  // Only the page changes; the rest of the address stays. (Dropping it lost the ?tour=1 that
  // Settings sends the reader here with, and the tour never started.)
  //
  // react-router's setter is a new function after every change of the address. Whatever depends on
  // it would run again at every turn, as asking the server for the memorized pages did.
  const setParamsRef = useLatest(setSearchParams);
  const showPage = useCallback((page) => {
    const params = addressParams();
    params.set('page', page);
    setParamsRef.current(params, { replace: true });
  }, [setParamsRef]);

  // ── Which page. One in the address always wins (dashboard links, bookmarks). A bare /library,
  // also pressed in the menu while reading, is the LAST PAGE THAT WAS OPEN, so that coming back is
  // like picking the mushaf up where it was put down. Without one the caller says which with
  // landOn(), once it knows: the first page not memorized yet, or page 1. Nothing is loaded until
  // then, so page 1 never flashes by on the way.
  const named = searchParams.has('page') ? clampPage(searchParams.get('page')) : null;
  const [last, setLast] = useState(lastOpenedPage);
  if (named != null && named !== last) setLast(named);
  const page = named ?? last;
  const landed = page != null;
  const currentPage = page ?? 1;
  useEffect(() => {
    if (named != null) storage.set('lastMushafPage', named);
    else if (last != null) showPage(last);
  }, [named, last, showPage]);
  const landOn = useCallback((first) => { if (!addressParams().has('page')) showPage(first); }, [showPage]);

  // A two-page spread needs width, so it is only honoured on large screens. It is anchored to
  // its right-hand page, which is the odd one.
  const [view, setView] = useStored('mushafView', (text) => (text === 'double' ? 'double' : 'single'));
  const twoPage = view === 'double' && isWide;
  const visiblePages = useMemo(() => {
    if (!twoPage) return [currentPage];
    const right = isOdd(currentPage) ? currentPage : currentPage - 1;
    return right < TOTAL_PAGES ? [right, right + 1] : [right];
  }, [twoPage, currentPage]);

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
    let to = clampPage(n);
    if (twoPage && !isOdd(to)) to -= 1;
    const from = askedRef.current ?? shownRef.current;
    if (to === from) return false;
    setTurnDir(to > from ? 'fwd' : 'back');
    askedRef.current = to === shownRef.current ? null : to;
    showPage(to);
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
  const setActivePage = (half) => setUsed({ of: visiblePages, page: half });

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
    const typed = pageFromInput(pageInput);
    if (typed == null) setPageInput(String(currentPage));
    else goToPage(typed);
  };

  const maxPage = twoPage ? TOTAL_PAGES - 1 : TOTAL_PAGES;
  return {
    currentPage, visiblePages, view, setViewMode, twoPage, pageStep,
    maxPage, atLast: currentPage >= maxPage, atFirst: currentPage <= 1,
    landed, landOn, goToPage, goNext, goPrev, turnDir, activePage, setActivePage,
    pageInput, setPageInput, commitPageInput,
  };
}
