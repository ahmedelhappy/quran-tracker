import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight, FiPause, FiPlay, FiX } from 'react-icons/fi';
import { TOTAL_AYAHS } from '../../data/quran';
import { TAFSIR_EDITIONS, getEdition } from '../../data/tafsirEditions';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { toArabicDigits } from '../../utils/formatNumber';
import { NARROWEST, WIDEST } from '../../utils/tafsirWidth';
import { ordOfKey } from '../../utils/verseIndex';
import InfoHint from '../InfoHint';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { selectCls } from '../ui/styles';
import Commentary, { CommentarySkeleton } from './Commentary';
import { useResize } from './useResize';

// Placed on the edge, so it changes nothing about the panel's own box.
function ResizeHandle({ resize }) {
  const { t } = useTranslation();
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t('library.tafsirResize')}
      aria-valuenow={resize.width}
      aria-valuemin={NARROWEST}
      aria-valuemax={WIDEST}
      tabIndex={0}
      data-testid="tafsir-resize"
      {...resize.handle}
      className={`absolute inset-y-0 start-0 w-3 -ms-1.5 cursor-col-resize z-10 group flex items-center justify-center touch-none ${
        resize.isDragging ? 'bg-brand-soft' : ''}`}
    >
      <span className="w-1 h-10 rounded-full bg-line-strong group-hover:bg-brand-ink group-focus-visible:bg-brand-ink transition-colors" />
    </div>
  );
}

// The arrows move the SELECTION, so the verse marked on the page goes along with the panel, over the page
// break too.
function Header({ edition }) {
  const { t } = useTranslation();
  const { names, tafsir: { verse, ord, dialog, close }, stepVerse } = useReaderContext();
  const arrow = { iconClassName: 'w-4.5 h-4.5 rtl:rotate-180' };
  return (
    <div className="flex items-start justify-between gap-2 ps-5 pe-3 pt-3 pb-2 shrink-0">
      <div className="min-w-0 pt-1">
        <div className="flex items-center gap-1">
          <h2 id={dialog.titleId} className="text-lg font-semibold text-ink truncate">
            {t(edition.kind === 'irab' ? 'library.irabTitle' : 'library.tafsir')}
          </h2>
          <InfoHint text={t('hints.tafsir')} label={t('library.tafsir')} />
        </div>
        {verse && <p data-testid="tafsir-verse-ref" className="text-sm text-muted">{names.verse(verse)}</p>}
      </div>
      <div className="flex items-center shrink-0">
        <IconButton
          icon={FiChevronLeft} {...arrow} label={t('tooltips.prevVerse')}
          onClick={() => stepVerse(-1)} disabled={ord == null || ord === 1}
        />
        <IconButton
          icon={FiChevronRight} {...arrow} label={t('tooltips.nextVerse')}
          onClick={() => stepVerse(1)} disabled={ord == null || ord === TOTAL_AYAHS}
        />
        <IconButton icon={FiX} label={t('tooltips.close')} onClick={close} />
      </div>
    </div>
  );
}

// The verse as the mushaf writes it, once its text is known: never an empty frame. (A verse known by its
// address alone, while its page is on its way, has none yet.)
function VerseText({ verse }) {
  if (!verse.textUthmani) return null;
  return (
    <div dir="rtl" data-testid="tafsir-verse-text" className="rounded-xl bg-paper ring-1 ring-review-line px-4 py-3">
      <p className="mushaf-text !text-xl text-ink">
        {verse.textUthmani}
        <span className="text-brand-ink select-none mx-1 text-[0.85em]">﴿{toArabicDigits(verse.ayahNumber)}﴾</span>
      </p>
    </div>
  );
}

function BookAndPlay({ edition }) {
  const { t } = useTranslation();
  const { names, recitation, tafsir } = useReaderContext();
  const ord = ordOfKey(tafsir.verse.verseKey);
  const isPlaying = ord === recitation.playingOrd && recitation.isPlaying;
  return (
    <div className="flex items-center gap-2">
      <select
        value={edition.id}
        aria-label={t('library.tafsirEdition')}
        onChange={(e) => tafsir.setEdition(e.target.value)}
        className={`${selectCls} min-w-0`}
      >
        {TAFSIR_EDITIONS.map(({ id, nameAr, nameEn }) => <option key={id} value={id}>{names.isArabic ? nameAr : nameEn}</option>)}
      </select>
      <Button variant="secondary" className="h-11 shrink-0" icon={isPlaying ? FiPause : FiPlay} onClick={() => recitation.toggleVerse(ord)}>
        {t(isPlaying ? 'library.pause' : 'library.act.play')}
      </Button>
    </div>
  );
}

function Body({ edition }) {
  const { t } = useTranslation();
  const { tafsir: { verse, verseKey } } = useReaderContext();
  if (verse) {
    return (
      <>
        <VerseText verse={verse} />
        <BookAndPlay edition={edition} />
        <Commentary edition={edition} verse={verse} />
      </>
    );
  }
  // A verse is picked and its page is on its way (a step across the page break).
  if (verseKey) return <CommentarySkeleton />;
  // Said, since an empty panel reads like a load that never finished.
  return <p data-testid="tafsir-empty" className="py-10 text-center text-ui text-muted">{t('library.tafsirPickVerse')}</p>;
}

// The tafsir: the verse, and its commentary in the chosen book (hooks/reader/useTafsirPanel.js).
//
// Below lg it is a sheet at the bottom of a phone and a side panel over the page of a tablet. From lg it is
// a COLUMN OF THE ROW, not something over the page: the page's column narrows, and the page, scaled as one,
// is drawn smaller instead of being covered. The side panel makes room for it (useReaderLayout).
//
// Mounted only while it is open, inside its own error boundary (pages/Library.jsx): a bad answer takes down
// this panel and not the reader (M-14).
export default function TafsirPanel() {
  const { names, layout, tafsir } = useReaderContext();
  const edition = getEdition(tafsir.edition);
  const resize = useResize({ width: tafsir.width, isOn: layout.isWide, isArabic: names.isArabic, onCommit: tafsir.setWidth });
  return (
    <>
      <div data-dialog-keep className="md:hidden fixed inset-0 bg-black/50 z-50" onClick={tafsir.close} />
      <div
        {...tafsir.dialog.dialogProps}
        data-testid="tafsir-panel"
        data-keeps-selection
        className="reader-panel reader-panel--end fixed z-50 bg-surface flex flex-col
 inset-x-0 bottom-0 max-h-[78dvh] rounded-t-3xl shadow-float
 md:inset-x-auto md:inset-y-0 md:end-0 md:w-[400px] md:max-h-none md:rounded-none md:border-s md:border-line
 lg:sticky lg:inset-auto lg:top-0 lg:h-dvh lg:pt-16 lg:z-auto lg:shrink-0 lg:shadow-none"
        style={layout.isWide ? { width: resize.width } : undefined}
      >
        {layout.isWide && <ResizeHandle resize={resize} />}
        <Header edition={edition} />
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4">
          <Body edition={edition} />
        </div>
      </div>
    </>
  );
}
