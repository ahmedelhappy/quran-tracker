import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { annotationsAPI } from '../../services/api';
import { marksOfRun } from '../../utils/pageMarks';
import { reportLoadFailure } from '../../utils/reportError';
import { keyOfOrd, pageOfOrd } from '../../utils/verseIndex';

// Every verse of the run, with the page it is marked on: the page on screen that shows it, as for a
// single verse, else the page it starts on. A run across a page turn marks each verse on its own.
const versesOf = (span, onScreen) => {
  const pageOnScreen = new Map(onScreen.map((v) => [v.verseKey, v.page]));
  return Array.from({ length: span.endOrd - span.startOrd + 1 }, (_, i) => {
    const ord = span.startOrd + i;
    const verseKey = keyOfOrd(ord);
    return { verseKey, page: pageOnScreen.get(verseKey) ?? pageOfOrd(ord) };
  });
};

// The marks of a picked run of verses: how much of it each covers, and changing them all at once.
//   span     the run whose actions are up, or null
//   counted  "12 verses", for the messages
export function useSpanMarks({ span, signedIn, verses, annotations, change, counted }) {
  const { t } = useTranslation();
  const run = useMemo(() => (span ? versesOf(span, verses) : null), [span, verses]);
  const pages = run?.map((v) => v.page);
  const from = pages && Math.min(...pages);
  const to = pages && Math.max(...pages);
  const isWanted = signedIn && run != null;

  // What it holds now, in ONE request however many pages it reaches: most are off screen. Read
  // again after every change of marks while it is up.
  const [retries, setRetries] = useState(0);
  const [read, setRead] = useState(null); // { from, to, list }
  const request = `${from}-${to}|${annotations.commits}|${retries}`;
  const [failedRequest, setFailedRequest] = useState(null);
  useEffect(() => {
    if (!isWanted) return;
    let isLatest = true;
    annotationsAPI.listVerseRange(from, to).then(
      (res) => { if (isLatest) setRead({ from, to, list: res.data?.data ?? [] }); },
      (error) => {
        reportLoadFailure(error, "a span's annotations");
        if (isLatest) setFailedRequest(request);
      },
    );
    return () => { isLatest = false; };
  }, [isWanted, from, to, request]);

  const marks = useMemo(
    () => (run && read?.from === from && read.to === to ? marksOfRun(run, read.list) : null),
    [run, read, from, to],
  );

  const changeAll = (kind, value, messageKey) => change(
    run.map((v) => ({ kind, pageNumber: v.page, verseKey: v.verseKey, value })),
    kind, t(messageKey, { verses: counted(run.length) }),
  );

  return {
    marks, // null until it is known
    failed: failedRequest === request,
    retry: () => setRetries((n) => n + 1),
    // It comes off when EVERY verse has it, else they all get it. `null` takes every colour off.
    pressColor: (color) => {
      if (!marks) return;
      const value = color == null || marks.colors[color] === 'all' ? null : color;
      changeAll('highlight', value, value ? 'library.span.highlightAdded' : 'library.span.highlightRemoved');
    },
    toggleHard: () => {
      if (!marks) return;
      const value = marks.hard !== 'all';
      changeAll('hard', value, value ? 'library.span.hardAdded' : 'library.span.hardRemoved');
    },
  };
}
