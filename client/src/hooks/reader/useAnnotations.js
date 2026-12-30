import { useCallback, useEffect, useRef, useState } from 'react';
import { TOTAL_PAGES } from '../../data/quran';
import { annotationsAPI } from '../../services/api';
import { reportError, reportLoadFailure } from '../../utils/reportError';
import { useLatest } from '../useLatest';

const NONE = []; // always the same one, so that nothing sees a change where there is none

// The list in a reply. Anything else (a misrouted request answers with a web page) is a failed
// load, not a list the reader would crash drawing, nor an empty one that reads as "none yet".
const listFrom = (res, what) => {
  const list = res.data?.data;
  if (!Array.isArray(list)) throw new Error(`Unexpected ${what} payload`);
  return list;
};

const readHard = async () => listFrom(await annotationsAPI.listByKind('hard'), 'hard list');

// The marked pages feed the reader's own drawing, above any error boundary: one entry without a real
// page would take the whole reader down, so it is left out here.
const isRealPage = (entry) =>
  Number.isInteger(entry?.pageNumber) && entry.pageNumber >= 1 && entry.pageNumber <= TOTAL_PAGES;
const readSummary = async () => {
  const list = listFrom(await annotationsAPI.getSummary(), 'annotation summary');
  const usable = list.filter(isRealPage);
  if (usable.length !== list.length) {
    reportError(new Error('Annotation summary entries without a page were left out'), {
      source: 'load', what: 'the annotation summary', dropped: list.length - usable.length,
    });
  }
  return usable;
};

// One list of the account's, read whole. A visitor has none: nothing is asked for.
function useAccountList(signedIn, read, what) {
  const [items, setItems] = useState([]);
  const [failed, setFailed] = useState(false);
  const signedInRef = useLatest(signedIn);
  const load = useCallback(() => {
    if (!signedInRef.current) return;
    read().then(
      (list) => { setItems(list); setFailed(false); },
      (error) => { reportLoadFailure(error, what); setFailed(true); },
    );
  }, [signedInRef, read, what]);
  useEffect(() => { if (signedIn) load(); }, [signedIn, load]);
  return { items, failed, load, clear: () => setItems([]) };
}

// The account's marks: highlights, notes, hard flags, text labels and ink, page by page, with the
// two lists that span every page (what is hard, and which pages hold anything).
//
// A page is in `byPage` only once a read of it has SUCCEEDED: that is what "known" means. A failed
// read used to count as "nothing here", and the first stroke then saved over the page's real ink
// (H-02). It keeps what was there, and the page is in `failedPages` for its Retry.
export function useAnnotations({ signedIn, ready, visiblePages }) {
  const signedInRef = useLatest(signedIn);
  const [byPage, setByPage] = useState(() => new Map());
  const [failedPages, setFailedPages] = useState(() => new Set());
  // page → the number of its latest read. An older reply never lands over a newer one.
  const readsRef = useRef(new Map());
  const nextRead = useCallback((page) => {
    const id = (readsRef.current.get(page) ?? 0) + 1;
    readsRef.current.set(page, id);
    return id;
  }, []);

  const load = useCallback((pages) => {
    if (!signedInRef.current) return;
    Promise.all(pages.map(async (page) => {
      const id = nextRead(page);
      const list = await annotationsAPI.listForPage(page).then((res) => res.data?.data ?? [], () => null);
      return { page, id, list };
    })).then((reads) => {
      const current = reads.filter(({ page, id }) => readsRef.current.get(page) === id);
      const read = current.filter(({ list }) => list);
      if (read.length) setByPage((prev) => new Map([...prev, ...read.map(({ page, list }) => [page, list])]));
      setFailedPages((prev) => {
        const next = new Set(prev);
        for (const { page, list } of current) { if (list) next.delete(page); else next.add(page); }
        return next;
      });
    });
  }, [signedInRef, nextRead]);
  useEffect(() => { if (ready && signedIn) load(visiblePages); }, [ready, signedIn, visiblePages, load]);

  const { items: hard, failed: hardFailed, load: loadHard, clear: clearHard } =
    useAccountList(signedIn, readHard, 'the hard list');
  const { items: summary, failed: summaryFailed, load: loadSummary, clear: clearSummary } =
    useAccountList(signedIn, readSummary, 'the annotation summary');

  // Every change of a verse's marks goes through here, its undo and redo too. The server is told
  // the STATE each verse should end in, and answers what each was before. By page, verse and kind,
  // never by id: a highlight that an undo brings back has a new one. One request, however many
  // verses.
  const [commits, setCommits] = useState(0);
  const visibleRef = useLatest(visiblePages);
  const commit = useCallback(async (ops) => {
    const res = await annotationsAPI.batch(ops);
    const results = res.data?.data?.results ?? [];
    const pages = new Set(results.map((r) => r.pageNumber));
    load([...pages].filter((page) => visibleRef.current.includes(page)));
    // The others are read again when they are next shown. Their copy goes, so that a visit can't
    // flash the state from before this change.
    setByPage((prev) => {
      const kept = [...prev].filter(([page]) => !pages.has(page) || visibleRef.current.includes(page));
      return kept.length === prev.size ? prev : new Map(kept);
    });
    if (results.some((r) => r.kind === 'hard')) loadHard();
    loadSummary();
    setCommits((n) => n + 1);
    return results;
  }, [load, loadHard, loadSummary, visibleRef]);

  return {
    hard, hardFailed, loadHard, summary, summaryFailed, loadSummary,
    byPage, failedPages, load, commit, commits,
    of: (page) => byPage.get(page) ?? NONE,
    // A verse's mark is set from what is on screen (a note's text, a colour on or off). On a page
    // whose read failed, the note sheet opened empty, and saving it replaced the stored note the
    // reader never saw (H-02): until the page is known those actions are off.
    isKnown: (page) => byPage.has(page) && !failedPages.has(page),
    // A read still on its way is out of date: don't let it land.
    retireRead: nextRead,
    reloadLists: () => {
      clearHard();
      clearSummary();
      loadHard();
      loadSummary();
    },
  };
}
