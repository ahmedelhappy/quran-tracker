import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight, FiX, FiPlay, FiPause } from 'react-icons/fi';
import ErrorNotice from './ErrorNotice';
import InfoHint from './InfoHint';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import { selectCls } from './ui/styles';
import {
  fetchPageTafsir, fetchEditionAyahTafsir, findTafsirRun, toArabicDigits, TAFSIR_EDITIONS,
} from '../services/quranApi';
import { ayahCount, ordOfKey, TOTAL_AYAHS } from '../utils/verseIndex';
import { reportError, reportLoadFailure } from '../utils/reportError';
import { TAFSIR_MIN_W, TAFSIR_MAX_W, TAFSIR_DEFAULT_W, clampTafsirWidth } from './tafsirWidth';

// The ayah's plain Uthmani text (basmala excluded), used for the legible
// preview. Taken verse-level from the API — word-level text is no longer
// fetched (it corrupts boundary page numbers; see mushafApi fetch note).
const verseText = (verse) => verse.textUthmani ?? '';

// Shown while the tafsir text loads, and while the panel waits on the page a
// cross-page step has just turned to.
const tafsirSkeleton = (
  <div className="flex flex-col gap-2.5 animate-pulse pt-1" dir="rtl">
    {Array(6).fill(0).map((_, i) => (
      <div key={i} className="h-4 rounded bg-sunken " style={{ width: `${95 - (i % 3) * 8}%` }} />
    ))}
  </div>
);

// The Library's tafsir panel: the verse, its commentary in the chosen edition,
// and the docked column's resize handle.
//
// Below lg it is a bottom sheet with a backdrop on phones and a side panel over the
// page on tablets. From lg it is a COLUMN OF THE ROW instead of a `fixed`
// overlay, so the reader column shrinks and the page — uniformly scaled inside
// its fixed 576×852 frame — simply renders smaller rather than being covered.
//
// Mounted only while the panel is open, inside its own error boundary: the
// commentary's loading state, the text split into paragraphs and the live width
// of a resize all live here, so a bad response crashes this panel and not the
// reader (M-14), and a resize re-renders this panel and not the whole Library
// (M-10). The boundary's Retry remounts it, which reads the commentary again.
//
// Which verse it shows is the reader's business (it follows the selection, and
// remembers the last verse when the selection goes): `verse` is that verse, or
// null while a verse's page is still arriving; `panelVerseKey` is null when
// nothing at all is picked.
export default function TafsirPanel({
  verse,
  panelVerseKey,
  edition,
  onEditionChange,
  dialog,
  onClose,
  isWide,
  width,
  onWidthCommit,
  stepOrd,
  onStep,
  playingOrd,
  isPlaying,
  onToggleVerseAudio,
  verseRef,
  fmtNum,
  isArabic,
}) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  // { from, to } when the edition returned one block for a run of verses rather
  // than for this verse alone — see findTafsirRun. null when it is per-ayah.
  const [run, setRun] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // The width while the handle is being dragged; null otherwise. The reader only
  // hears about the result, on release.
  const [dragWidth, setDragWidth] = useState(null);
  const shownWidth = dragWidth ?? width;
  const ed = TAFSIR_EDITIONS.find((e) => e.id === edition) ?? TAFSIR_EDITIONS[0];

  // A new verse, edition or Retry starts a fresh read: the old commentary goes
  // and the skeleton shows, in the same render (React's "adjust state when a
  // prop changes" pattern), and the effect below fetches.
  const [readFor, setReadFor] = useState({ verse, ed, reloadKey });
  if (readFor.verse !== verse || readFor.ed !== ed || readFor.reloadKey !== reloadKey) {
    setReadFor({ verse, ed, reloadKey });
    setLoading(true);
    setError(false);
    setText('');
    setRun(null);
  }

  useEffect(() => {
    if (!verse) return;
    let cancelled = false;
    const load = ed.source === 'page'
      ? fetchPageTafsir(verse.page, ed.edition).then(list =>
          list.find(a => a.number === verse.id)?.text ?? '')
      : fetchEditionAyahTafsir(ed, verse.surahNumber, verse.ayahNumber);
    load
      .then(loaded => {
        if (cancelled) return;
        setText(loaded);
        // Only the spa5k editions still hand back one block for a whole passage —
        // the hefz ones are per-ayah, and the page ones always were. Work out how
        // far a block reaches only AFTER the text is on screen, so the banner
        // never costs the reader any waiting.
        if (ed.source !== 'ayah') return;
        findTafsirRun(ed.slug, verse.surahNumber, verse.ayahNumber, ayahCount(verse.surahNumber), loaded)
          .then(found => { if (!cancelled && found.to > found.from) setRun(found); })
          // The label is a nicety — never fail the read over it. findTafsirRun
          // already treats a failed probe as "not the same text", so whatever
          // reaches here is a bug in it: reported, not shown.
          .catch((err) => reportError(err, { source: 'load', what: 'the tafsir run label' }));
      })
      .catch((err) => { reportLoadFailure(err, `tafsir for ${verse.verseKey}`); if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [verse, ed, reloadKey]);

  // The commentary as real paragraphs. Every line break in the source starts a new
  // one — for a book like Aysar those are its labelled definitions, one per line —
  // and the styles give them modest spacing instead of the full blank line a
  // pre-wrapped block used to produce. Kept as one element, so a resize, which
  // re-renders the panel per move, never re-renders a long commentary.
  const paragraphs = useMemo(
    () => text.split(/\n+/).map((para) => para.trim()).filter(Boolean).map((para, i) => <p key={i}>{para}</p>),
    [text]
  );

  // Drag the panel's inner edge to resize it. The handle always sits on the
  // panel's INLINE-START edge — the side facing the mushaf in both writing
  // directions — so dragging toward the mushaf widens the panel in LTR and
  // dragging away from it does in RTL; `dir` decides which way that is.
  // Ends a resize in progress without committing it: the panel is closing (Escape,
  // the close button) or the layout left the docked column, and the window listeners
  // must not outlive it.
  const endResizeRef = useRef(null);
  useEffect(() => () => endResizeRef.current?.(), []);
  useEffect(() => { if (!isWide) endResizeRef.current?.(); }, [isWide]);

  const startResize = useCallback((e) => {
    if (e.button != null && e.button !== 0) return;
    e.preventDefault();          // never start a text selection or a page-turn swipe
    e.stopPropagation();
    const startX = e.clientX;
    const startW = width;
    const rtl = document.documentElement.getAttribute('dir') === 'rtl';
    const widthAt = (ev) => clampTafsirWidth(startW + (rtl ? ev.clientX - startX : startX - ev.clientX));
    setDragWidth(startW);
    const onMove = (ev) => {
      // Inline-start edge: in LTR the panel grows as the pointer moves LEFT.
      setDragWidth(widthAt(ev));
    };
    const stop = () => {
      endResizeRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    const onUp = (ev) => {
      stop();
      setDragWidth(null);
      onWidthCommit(widthAt(ev));
    };
    endResizeRef.current = () => { stop(); setDragWidth(null); };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [width, onWidthCommit]);

  // Same job from the keyboard, for anyone not using a pointer.
  // The arrow moves the handle the way it points, as the pointer drag does: the
  // panel is on the right in English (left widens it) and on the left in Arabic
  // (right widens it). A key the handle uses is spent here — it used to reach
  // the reader's own handler too and turn the page as well (M-12).
  const onResizeKey = useCallback((e) => {
    const step = e.shiftKey ? 64 : 16;
    const widen = isArabic ? 'ArrowRight' : 'ArrowLeft';
    const narrow = isArabic ? 'ArrowLeft' : 'ArrowRight';
    let next = null;
    if (e.key === widen) next = width + step;
    else if (e.key === narrow) next = width - step;
    else if (e.key === 'Home') next = TAFSIR_MIN_W;
    else if (e.key === 'End') next = TAFSIR_MAX_W;
    if (next == null) return;
    e.preventDefault();
    e.stopPropagation();
    onWidthCommit(clampTafsirWidth(next));
  }, [width, onWidthCommit, isArabic]);

  const ord = verse ? ordOfKey(verse.verseKey) : null;
  const playing = ord != null && ord === playingOrd && isPlaying;

  return (
    <>
      <div data-dialog-keep className="md:hidden fixed inset-0 bg-black/50 z-50" onClick={onClose} />
      <div
        {...dialog.dialogProps}
        data-testid="tafsir-panel"
        data-keeps-selection
        className="reader-panel reader-panel--end fixed z-50 bg-surface flex flex-col
 inset-x-0 bottom-0 max-h-[78dvh] rounded-t-3xl shadow-float
 md:inset-x-auto md:inset-y-0 md:end-0 md:w-[400px] md:max-h-none md:rounded-none md:border-s md:border-line
 lg:sticky lg:inset-auto lg:top-0 lg:h-dvh lg:pt-16 lg:z-auto lg:shrink-0 lg:shadow-none"
        style={isWide ? { width: shownWidth } : undefined}
      >
        {/* Resize handle on the panel's inner edge — only where the panel is
            part of the layout. Absolutely positioned, so it changes nothing about
            the panel's own box. */}
        {isWide && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t('library.tafsirResize')}
            aria-valuenow={shownWidth}
            aria-valuemin={TAFSIR_MIN_W}
            aria-valuemax={TAFSIR_MAX_W}
            tabIndex={0}
            data-testid="tafsir-resize"
            onPointerDown={startResize}
            onKeyDown={onResizeKey}
            onDoubleClick={() => onWidthCommit(clampTafsirWidth(TAFSIR_DEFAULT_W))}
            className={`absolute inset-y-0 start-0 w-3 -ms-1.5 cursor-col-resize z-10 group flex items-center justify-center touch-none ${
              dragWidth != null ? 'bg-brand-soft' : ''}`}
          >
            <span className="w-1 h-10 rounded-full bg-line-strong group-hover:bg-brand-ink group-focus-visible:bg-brand-ink transition-colors" />
          </div>
        )}

        <div className="flex items-start justify-between gap-2 ps-5 pe-3 pt-3 pb-2 shrink-0">
          <div className="min-w-0 pt-1">
            <div className="flex items-center gap-1">
              <h2 id={dialog.titleId} className="text-lg font-semibold text-ink truncate">
                {t(ed.kind === 'irab' ? 'library.irabTitle' : 'library.tafsir')}
              </h2>
              <InfoHint text={t('hints.tafsir')} label={t('library.tafsir')} />
            </div>
            {verse && <p data-testid="tafsir-verse-ref" className="text-sm text-muted">{verseRef(verse)}</p>}
          </div>
          {/* Prev/next move the SELECTION, so the mushaf's highlight travels
              with the panel — crossing to the next page when it runs off
              the end of the visible one. */}
          <div className="flex items-center shrink-0">
            <IconButton icon={FiChevronLeft} iconClassName="w-[18px] h-[18px] rtl:rotate-180" label={t('tooltips.prevVerse')} onClick={() => onStep(-1)} disabled={stepOrd == null || stepOrd === 1} />
            <IconButton icon={FiChevronRight} iconClassName="w-[18px] h-[18px] rtl:rotate-180" label={t('tooltips.nextVerse')} onClick={() => onStep(1)} disabled={stepOrd == null || stepOrd === TOTAL_AYAHS} />
            <IconButton icon={FiX} label={t('tooltips.close')} onClick={onClose} />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4">
          {/* Nothing selected at all: say so. An empty panel reads like a
              load that never finished. (A selected verse whose page is
              still arriving — a cross-page step — keeps the skeleton,
              because that one really IS loading.) */}
          {!verse && !panelVerseKey ? (
            <p data-testid="tafsir-empty" className="py-10 text-center text-[15px] text-muted">{t('library.tafsirPickVerse')}</p>
          ) : !verse ? tafsirSkeleton : (
            <>
              {/* The verse, mushaf-styled — only once its text is known, never an empty frame */}
              {verseText(verse) && (
                <div dir="rtl" data-testid="tafsir-verse-text" className="rounded-xl bg-paper ring-1 ring-review-line px-4 py-3">
                  <p className="mushaf-text !text-xl text-ink">
                    {verseText(verse)}
                    <span className="text-brand-ink select-none mx-1 text-[0.85em]">
                      ﴿{toArabicDigits(verse.ayahNumber)}﴾
                    </span>
                  </p>
                </div>
              )}
              <div className="flex items-center gap-2">
                <select
                  value={edition}
                  aria-label={t('library.tafsirEdition')}
                  onChange={e => onEditionChange(e.target.value)}
                  className={`${selectCls} min-w-0`}
                >
                  {TAFSIR_EDITIONS.map(option => (
                    <option key={option.id} value={option.id}>{isArabic ? option.nameAr : option.nameEn}</option>
                  ))}
                </select>
                <Button variant="secondary" className="h-11 shrink-0" icon={playing ? FiPause : FiPlay} onClick={() => onToggleVerseAudio(ord)}>
                  {t(playing ? 'library.pause' : 'library.act.play')}
                </Button>
              </div>

              {loading ? tafsirSkeleton
                : error ? <ErrorNotice message={t('library.tafsirError')} onRetry={() => setReloadKey(k => k + 1)} />
                  : (
                    <>
                      {/* This book comments on a whole passage at once and returns
                          the same text for every verse in it. Say so, rather than
                          let it look as though the wrong verse loaded. */}
                      {run && (
                        <p data-testid="tafsir-run" dir={isArabic ? 'rtl' : 'ltr'} className="rounded-xl bg-review-soft px-3.5 py-2.5 text-[13px] text-review-ink">
                          {t('library.tafsirCovers', { from: fmtNum(run.from), to: fmtNum(run.to) })}
                        </p>
                      )}
                      <div data-testid="tafsir-text" dir="rtl" className="tafsir-prose text-ink">
                        {paragraphs}
                      </div>
                    </>
                  )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
