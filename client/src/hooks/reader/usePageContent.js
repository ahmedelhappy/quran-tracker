import { useCallback, useEffect, useMemo, useState } from 'react';
import { ensurePageFont } from '../../services/mushaf/pageFonts';
import { fetchMushafPage, peekMushafPage, takeReadyPages } from '../../services/mushaf/pages';
import { buildPageOrder } from '../../utils/pageOrder';
import { reportLoadFailure } from '../../utils/reportError';

const loadPage = async (page) => {
  const [data] = await Promise.all([fetchMushafPage(page), ensurePageFont(page)]);
  return data;
};

// The words and glyph font of the pages on screen. `ready` holds everything back until it is
// known which page to open.
//
// When all of it is in memory already, the usual case (services/mushaf/pagePrefetch.js keeps the
// neighbours ready), the pages are drawn in the SAME render that turned to them: no loading
// state, no await, no extra commit. Only otherwise are they fetched, with the old page left on
// screen meanwhile.
export function usePageContent({ visiblePages, ready }) {
  const [retries, setRetries] = useState(0);
  const wanted = `${visiblePages.join(',')}|${retries}`;
  // The pages, with what they are the answer to.
  const [arrived, setArrived] = useState({ to: null, pages: [] });
  const [failed, setFailed] = useState(null);
  const { pages } = arrived;
  const hasArrived = arrived.to === wanted;
  if (ready && !hasArrived) {
    const inMemory = takeReadyPages(visiblePages);
    if (inMemory) setArrived({ to: wanted, pages: inMemory });
  }
  const hasFailed = !hasArrived && failed === wanted;

  useEffect(() => {
    if (!ready || hasArrived) return;
    let cancelled = false;
    Promise.all(visiblePages.map(loadPage)).then(
      (datas) => { if (!cancelled) setArrived({ to: wanted, pages: datas }); },
      (error) => {
        reportLoadFailure(error, `mushaf pages ${visiblePages.join(', ')}`);
        if (!cancelled) setFailed(wanted);
      },
    );
    return () => { cancelled = true; };
  }, [visiblePages, wanted, hasArrived, ready]);

  // The page just before the first visible one, for a juz, hizb or quarter that begins on the
  // very first verse: drawing its ornament needs to know the quarter the previous page ended in.
  // It matters on cold jumps; while reading on, that page is in memory already.
  const [, redraw] = useState(0);
  const before = visiblePages[0] - 1;
  useEffect(() => {
    if (!ready || before < 1 || peekMushafPage(before)) return;
    let cancelled = false;
    fetchMushafPage(before)
      .then(() => { if (!cancelled) redraw((n) => n + 1); })
      .catch(() => { /* the ornament just won't show */ });
    return () => { cancelled = true; };
  }, [before, ready]);

  // Every verse on screen, in reading order, with the page it sits on. A verse that crosses a
  // page break comes with both pages; the first counts, so the list has each verse once.
  const verses = useMemo(() => {
    const byKey = new Map();
    for (const { page, verses: onPage } of pages) {
      for (const verse of onPage) {
        if (!byKey.has(verse.verseKey)) byKey.set(verse.verseKey, { ...verse, page });
      }
    }
    return [...byKey.values()];
  }, [pages]);
  const pageOrders = useMemo(() => new Map(pages.map((data) => [data.page, buildPageOrder(data)])), [pages]);

  return {
    pages, verses, pageOrders,
    hasArrived, hasFailed, loading: !hasArrived && !hasFailed,
    isReady: hasArrived && verses.length > 0, // something to recite
    retry: useCallback(() => setRetries((n) => n + 1), []),
  };
}
