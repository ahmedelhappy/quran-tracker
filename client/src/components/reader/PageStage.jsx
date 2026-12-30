import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight, FiRefreshCw } from 'react-icons/fi';
import { useReaderContext } from '../../hooks/reader/readerContext';
import Button from '../ui/Button';
import MushafCard from './MushafCard';

const SKELETON_LINES = 15;

// A page on its way: the card, with bars for its lines.
const PageSkeleton = () => (
  <div className="mushaf-card flex-1 min-w-0 rounded-xl sm:rounded-2xl ring-1 ring-review-line bg-paper px-2 pt-1.5 pb-1 sm:px-4 sm:pt-2 sm:pb-1.5" aria-hidden="true">
    <div className="min-h-8 mb-1" />
    <div className="mushaf-canvas-frame">
      <div className="mushaf-canvas">
        <div className="absolute inset-0 px-[6%] py-[5%] flex flex-col justify-between animate-pulse" dir="rtl">
          {Array.from({ length: SKELETON_LINES }, (_, i) => (
            <div key={i} className="h-[2.4%] rounded-full bg-review-line/50" style={{ width: `${94 - ((i * 7) % 4) * 3}%` }} />
          ))}
        </div>
      </div>
    </div>
    <div className="mt-1 min-h-9" />
  </div>
);

// The page's sides turn it, and light up under a pointer (a finger swipes). LEFT is forward in a
// right-to-left book, in both languages.
function EdgeButtons() {
  const { t } = useTranslation();
  const { nav } = useReaderContext();
  return (
    <>
      <button type="button" onClick={nav.goNext} disabled={nav.atLast} aria-label={t('library.nextPage')} className="mushaf-edge-zone mushaf-edge-zone--next">
        <FiChevronLeft className="w-6 h-6" />
      </button>
      <button type="button" onClick={nav.goPrev} disabled={nav.atFirst} aria-label={t('library.prevPage')} className="mushaf-edge-zone mushaf-edge-zone--prev">
        <FiChevronRight className="w-6 h-6" />
      </button>
    </>
  );
}

function LoadError() {
  const { t } = useTranslation();
  const { content } = useReaderContext();
  return (
    <div role="alert" className="mushaf-card min-h-[50vh] rounded-xl sm:rounded-2xl ring-1 ring-review-line bg-paper px-6 flex flex-col items-center justify-center gap-4 text-center">
      <p className="max-w-[32ch] text-ui text-ink">{t('library.loadError')}</p>
      <Button icon={FiRefreshCw} onClick={content.retry}>{t('common.retry')}</Button>
    </div>
  );
}

// The page, or the two of a spread, the right-hand one first. The cards keep their place (their
// key) across a turn, so that only what is in them slides.
function Pages() {
  const { nav, content } = useReaderContext();
  const row = nav.twoPage
    ? { className: 'w-full flex gap-3 items-stretch', style: { direction: 'rtl' } }
    : { className: 'w-full' };
  if (content.pages.length === 0) {
    return <div {...row}>{nav.visiblePages.map((page) => <PageSkeleton key={page} />)}</div>;
  }
  const shown = nav.twoPage ? content.pages : content.pages.slice(0, 1);
  return (
    // Later turns keep the old page until the new one is in, dimmed only once it takes long enough
    // to be noticed (delay-150), so a quick load never flashes.
    <div className={`transition-opacity duration-200${content.loading ? ' opacity-60 delay-150' : ''}`} aria-busy={content.loading || undefined}>
      <div {...row}>{shown.map((pageData, side) => <MushafCard key={side} pageData={pageData} />)}</div>
    </div>
  );
}

// The page in its scroll box. Zoomed, the box is the window the page is panned in; at the default
// fit it does not scroll at all (services/zoom/pageZoom.js).
export default function PageStage() {
  const { nav, content, stage: { scrollerRef, viewportRef }, menu, drag, swipe } = useReaderContext();
  return (
    <div ref={scrollerRef} className={`mushaf-scroller w-full ${nav.twoPage ? 'mushaf-spread-cap' : 'mushaf-page-cap'}`}>
      <div
        ref={viewportRef}
        className="mushaf-viewport relative"
        onPointerDownCapture={(e) => { menu.pressedAt(e.clientX, e.clientY); drag.onPointerDown(e); }}
        onClickCapture={drag.onClickCapture}
        {...swipe}
      >
        {content.pages.length > 0 && !content.hasFailed && <EdgeButtons />}
        {content.hasFailed ? <LoadError /> : <Pages />}
      </div>
    </div>
  );
}
