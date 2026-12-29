import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { annotationsAPI, getSessionToken } from '../../services/api';
import { InkBook } from '../../services/inkBook';
import { apiErrorMessage } from '../../utils/apiError';
import { useFmtNum } from '../useFmtNum';
import { useLatest } from '../useLatest';
import { useToast } from '../useToast';

const inkStepsOf = (pages) => (step) => step.type === 'ink' && pages.includes(step.page);

// The working copies of the ink (services/inkBook.js) while drawing is on, tied to the account's
// annotations, the undo history and the life of the tab. Answers the book and what it holds.
export function useInk({ isOn, visiblePages, annotations, history }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { showToast } = useToast();
  const [strokes, setStrokes] = useState({}); // page → strokes
  const latest = useLatest({
    landed: annotations.retireRead,
    saved: (pages) => {
      annotations.loadSummary();
      // What is held for these pages is from before the save. Turning back to one of them would
      // start from it, with the new ink gone.
      annotations.load(pages);
    },
    merged: (pages) => {
      // The steps are older than the other side's strokes: going back through them would quietly
      // erase those again.
      history.drop(inkStepsOf(pages));
      showToast(t('library.draw.merged'), 'info');
    },
    failed: (error) => showToast(apiErrorMessage(error, t, 'library.draw.saveFailed'), 'error'),
    // The toasts outlive the reader, so this can still be said after it is gone.
    lost: (page) => showToast(t('library.draw.lostOnLeave', { n: fmtNum(page) }), 'error'),
  });
  const [book] = useState(() => new InkBook(annotationsAPI, {
    changed: setStrokes,
    landed: (page) => latest.current.landed(page),
    saved: (pages) => latest.current.saved(pages),
    merged: (pages) => latest.current.merged(pages),
    failed: (error) => latest.current.failed(error),
  }));

  const { byPage } = annotations;
  const { drop } = history;
  useEffect(() => {
    if (!isOn) return;
    const storedOn = (page) => {
      if (!byPage.has(page)) return null;
      const drawing = byPage.get(page).find((a) => a.kind === 'drawing');
      return { at: drawing?.updatedAt ?? null, strokes: drawing?.strokes ?? [] };
    };
    const reset = book.follow(visiblePages, storedOn, getSessionToken());
    if (reset.length) drop(inkStepsOf(reset));
  }, [isOn, visiblePages, byPage, book, drop]);

  // Hidden (another tab, the phone locking): save now, the page may never come back. Closed: the
  // requests that outlive it. While saves are failing those would most likely fail too, so ask
  // before the tab goes.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') book.flush(); };
    const onPageHide = () => book.saveOnUnload();
    const onBeforeUnload = (e) => {
      if (!book.isStuck) return;
      e.preventDefault();
      e.returnValue = ''; // older browsers ask only with this set
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [book]);

  // Leaving the reader mid-stroke, with the app still open.
  useEffect(() => () => {
    const { lost } = latest.current;
    book.leave((page, error) => {
      console.error(`Unsaved ink on page ${page}:`, error.response?.status ?? error.message);
      lost(page);
    });
  }, [book, latest]);

  return { book, strokes };
}
