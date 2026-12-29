import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { progressAPI } from '../../services/api';
import { TOTAL_PAGES } from '../../utils/readerNav';
import { useFmtNum } from '../useFmtNum';
import { useToast } from '../useToast';

const NOTHING = { load: 'loading', pages: new Set(), partial: new Map() };

const fromReply = (res) => ({
  load: 'ready',
  pages: new Set(res.data?.data?.memorizedPages ?? []),
  partial: new Map((res.data?.data?.partialPages ?? []).map((p) => [p.pageNumber, p.fraction])),
});

const withPage = ({ pages, partial, ...rest }, page, memorized) => {
  const next = { ...rest, pages: new Set(pages), partial: new Map(partial) };
  if (memorized) next.pages.add(page);
  else next.pages.delete(page);
  next.partial.delete(page); // whole now, or gone
  return next;
};

const firstNotIn = (pages) => {
  for (let page = 1; page <= TOTAL_PAGES; page++) if (!pages.has(page)) return page;
  return 1;
};

// The account's memorized pages, for the tick under each page. A page known in part is in both
// `pages` and `partial` (page → its share).
//
// `load` says whether they are the account's real progress. A failed load used to look exactly
// like "nothing memorized", and every tick acted on that empty view: one untick wiped 40 pages
// (H-02). Until it is 'ready' the ticks are off and say why; 'error' offers a retry.
export function useMemorizedPages({ signedIn, authLoading, landOn, onUse }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { showToast } = useToast();
  const [progress, setProgress] = useState(NOTHING);
  const [saving, setSaving] = useState(false);
  const requestRef = useRef(0);
  const [wasSignedIn, setWasSignedIn] = useState(signedIn);
  if (wasSignedIn !== signedIn) { // signed out in another tab, say
    setWasSignedIn(signedIn);
    setProgress(NOTHING);
  }

  // Only the latest reply counts. Only the request's own failure is a load failure: a mistake in
  // working with the reply surfaces as itself, not as "Couldn't load your memorized pages".
  const read = useCallback((what, { onPages, onFailure } = {}) => {
    const request = ++requestRef.current;
    progressAPI.getAllProgress().then((res) => {
      if (request !== requestRef.current) return;
      const next = fromReply(res);
      setProgress(next);
      onPages?.(next.pages);
    }, (error) => {
      if (request !== requestRef.current) return;
      console.error(`Library: ${what} failed`, error.response?.status ?? error.code ?? error);
      setProgress((prev) => ({ ...prev, load: 'error' }));
      onFailure?.();
    });
  }, []);

  // With no other page to open, the Library opens the first one not memorized yet. A visitor has
  // no progress to ask for, and simply opens page 1.
  const load = useCallback(() => read('GET /progress/all', {
    onPages: (pages) => landOn(firstNotIn(pages)),
    onFailure: () => landOn(1),
  }), [read, landOn]);
  useEffect(() => {
    if (authLoading) return;
    if (signedIn) { load(); return; }
    requestRef.current += 1; // a reply still on its way was the account's
    landOn(1);
  }, [authLoading, signedIn, load, landOn]);

  const retry = () => { setProgress((prev) => ({ ...prev, load: 'loading' })); load(); };

  // After a change made elsewhere on the page (verses marked). If this fails, the screen still
  // shows the state from BEFORE that change, so it is the same load error rather than a silently
  // stale view.
  const refresh = () => { if (signedIn) read('refreshing memorized pages'); };

  // One page's change: shown at once, and taken back if it cannot be saved.
  const change = async (page, memorized, request, toast) => {
    onUse();
    setSaving(true);
    setProgress((prev) => withPage(prev, page, memorized));
    try {
      await request();
      showToast(...toast);
    } catch (error) {
      // Marked in another tab or device since this view loaded: what was asked for is already
      // true, so the tick stays.
      if (error.response?.data?.code === 'ALREADY_MEMORIZED') { showToast(...toast); return; }
      setProgress(progress);
      showToast(t('common.error'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // The page goes back as memorized before today, so it does not take the place of one of
  // today's new pages.
  const restore = async (page) => {
    setProgress((prev) => ({ ...prev, pages: new Set(prev.pages).add(page) }));
    try {
      await progressAPI.changeMemorized({ add: [page] });
      showToast(t('library.markedToast', { n: fmtNum(page) }), 'success');
    } catch {
      setProgress((prev) => withPage(prev, page, false));
      showToast(t('common.error'), 'error');
    }
  };

  const isPartial = (page) => progress.partial.has(page);
  // The tick under a page. Half a page is finished by it, not thrown away.
  const toggle = (page) => {
    if (progress.load !== 'ready' || saving) return;
    if (progress.pages.has(page) && !isPartial(page)) {
      // Only this page: replacing the whole set refused the untick whenever this view was old.
      change(page, false, () => progressAPI.changeMemorized({ remove: [page] }), [
        t('library.unmarkedToast', { n: fmtNum(page) }), 'success',
        { action: { label: t('library.history.undo'), onClick: () => restore(page) } },
      ]);
    } else {
      // wholePage: this button means the whole page, even when a half-page plan serves half of it
      // today.
      change(page, true, () => progressAPI.markComplete({ pageNumber: page, type: 'new', wholePage: true }), [
        t('library.markedToast', { n: fmtNum(page) }), 'success',
      ]);
    }
  };

  return { load: progress.load, pages: progress.pages, partial: progress.partial, saving, toggle, retry, refresh };
}
