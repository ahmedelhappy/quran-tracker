import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useLoad } from '../../hooks/useLoad';
import { fetchTafsir, findTafsirRun } from '../../services/tafsir';
import ErrorNotice from '../ErrorNotice';

export const CommentarySkeleton = () => (
  <div className="flex flex-col gap-2.5 animate-pulse pt-1" dir="rtl">
    {[95, 87, 79, 95, 87, 79].map((width, i) => <div key={i} className="h-4 rounded bg-sunken" style={{ width: `${width}%` }} />)}
  </div>
);

// Some books comment on a whole passage at once, and give the same text for every verse in it. Said, rather
// than let it look as though the wrong verse came. Worked out only once the text is on screen, so that it
// never costs the reader any waiting.
function PassageNote({ edition, verse, text }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const read = useCallback(() => findTafsirRun(edition, verse, text), [edition, verse, text]);
  const { data: run } = useLoad(read, 'how far a tafsir reaches');
  if (!run || run.from === run.to) return null;
  return (
    <p data-testid="tafsir-run" dir={i18n.dir()} className="rounded-xl bg-subtle px-3.5 py-2.5 text-caption text-ink-2">
      {t('library.tafsirCovers', { from: fmtNum(run.from), to: fmtNum(run.to) })}
    </p>
  );
}

// What the chosen book says on a verse. Another verse or another book starts over: the old text goes at
// once.
export default function Commentary({ edition, verse }) {
  const { t } = useTranslation();
  const read = useCallback(() => fetchTafsir(edition, verse), [edition, verse]);
  const { data: text, isLoading, failure, reload } = useLoad(read, `tafsir for ${verse.verseKey}`);

  // Every line break in the source starts a paragraph (in a book like Aysar those are its labelled
  // definitions, one to a line). Kept as elements, so that a resize never draws a long commentary again.
  const paragraphs = useMemo(
    () => (text ?? '').split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line, i) => <p key={i}>{line}</p>),
    [text],
  );

  if (isLoading) return <CommentarySkeleton />;
  if (failure) return <ErrorNotice message={t('library.tafsirError')} onRetry={reload} />;
  return (
    <>
      <PassageNote edition={edition} verse={verse} text={text} />
      <div data-testid="tafsir-text" dir="rtl" className="tafsir-prose text-ink">{paragraphs}</div>
    </>
  );
}
