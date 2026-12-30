import { useTranslation } from 'react-i18next';
import ErrorBoundary from '../components/ErrorBoundary';
import { RegionFallback } from '../components/ErrorNotice';
import Navbar from '../components/navbar/Navbar';
import PickActions from '../components/reader/actions/PickActions';
import CompactBar from '../components/reader/bar/CompactBar';
import SelfTestBar from '../components/reader/bar/SelfTestBar';
import WideBar from '../components/reader/bar/WideBar';
import DrawMenu from '../components/reader/DrawMenu';
import NoteSheet from '../components/reader/NoteSheet';
import PageStage from '../components/reader/PageStage';
import ReaderPanel from '../components/reader/panel/ReaderPanel';
import ReaderSheets from '../components/reader/panel/ReaderSheets';
import ReaderDialogs from '../components/reader/ReaderDialogs';
import { FindBar, SearchBox } from '../components/reader/ReaderSearch';
import RecitationAudio from '../components/reader/recitation/RecitationAudio';
import TafsirPanel from '../components/tafsir/TafsirPanel';
import { ReaderContext } from '../hooks/reader/readerContext';
import { useReader } from '../hooks/reader/useReader';

// The line above the page, while there is something to say about it: how to uncover a page that is
// being tested, or, until the first tap, that a verse can be tapped. (A phone has the first in its
// bar.)
const noticeOf = ({ layout, selfTest, picking }) => {
  if (selfTest.concealing) return layout.isWide ? 'test' : null;
  return picking.knowsTap ? null : 'tap';
};

// The reader: the 604 pages of the mushaf. What it knows and does is in useReader(), which every
// part takes from by context; here is only what is on screen, and where.
//
// Each pane has a boundary of its own (M-14): a crash in the panel, the bar, the tafsir or the
// search box is shown in its place, with Retry, while the page stays readable.
export default function Library() {
  const { t } = useTranslation();
  const reader = useReader();
  const { layout, recitation, picked, menu, drawing, tour, note, labels, tafsir, search, reloadPanel } = reader;
  const notice = noticeOf(reader);
  const barFailed = ({ reset }) => <RegionFallback className="w-full" onRetry={reset} />;

  return (
    <ReaderContext value={reader}>
      <div className="min-h-dvh bg-canvas">
        {/* The window belongs to the page. With a pointer the navbar slides away after a few idle
            seconds, by transform, so the page never jumps; on a touch screen it scrolls away. */}
        <Navbar autoHide scrollAway={!layout.isWide} holdOpen={tour.isRunning || note.sheet != null || labels.reading != null} />
        {search.find && <FindBar />}

        {/* From lg the panels dock against the WINDOW's edges, as an editor's side bars do, and the
            page is what is between them. */}
        <main id="main-content" className="flex items-start">
          {/* Not shown, but a screen reader's list of headings and the skip link need it. */}
          <h1 className="sr-only">{t('nav.library')}</h1>

          {layout.panelShown && (
            <ErrorBoundary name="reader sidebar" onReset={reloadPanel} fallback={({ reset }) => <RegionFallback className="w-80 shrink-0 mt-20 ms-4" onRetry={reset} />}>
              <ReaderPanel />
            </ErrorBoundary>
          )}

          {/* 1620px is the widest spread (1560) and this column's gutters: without a panel it would
              stretch across an ultrawide screen. */}
          <div
            className="reader-column flex-1 min-w-0 max-w-[1620px] mx-auto flex flex-col"
            style={notice ? { '--reader-notice': '2.75rem' } : undefined}
          >
            {notice && (
              <div className="min-h-11 flex items-center justify-center text-center">
                {notice === 'test' ? <SelfTestBar /> : <p className="text-caption text-ink-2">{t('hints.libraryVerseTap')}</p>}
              </div>
            )}
            <PageStage />
            {layout.isWide && (
              <div className="sticky bottom-3 z-20 mt-auto pt-3">
                <ErrorBoundary name="audio player" fallback={barFailed}><WideBar /></ErrorBoundary>
              </div>
            )}
            {/* Outside the bar's boundary: these hold the playback, and Retry only redraws the
                controls around it. */}
            <RecitationAudio player={recitation.player} onVerseEnd={recitation.onVerseEnd} />
          </div>

          {tafsir.isOpen && (
            <ErrorBoundary name="tafsir panel" fallback={({ reset }) => (
              <div className="fixed bottom-24 inset-x-4 z-50 md:inset-x-auto md:end-6 md:w-96">
                <RegionFallback className="shadow-lg" onRetry={reset} onDismiss={tafsir.close} />
              </div>
            )}>
              <TafsirPanel />
            </ErrorBoundary>
          )}

          {!layout.isWide && <ErrorBoundary name="audio player" fallback={barFailed}><CompactBar /></ErrorBoundary>}
          {picked.menuShown && (
            <PickActions layout="popover" style={{ transform: `translate(${menu.position.x}px, ${menu.position.y}px)` }} />
          )}
          {layout.isWide && drawing.isOn && drawing.toolsOpen && <DrawMenu />}
        </main>

        {!layout.isWide && <ReaderSheets />}
        {note.sheet && <NoteSheet />}
        <ReaderDialogs />
        {search.wasOpened && <SearchBox />}
      </div>
    </ReaderContext>
  );
}
