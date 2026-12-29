import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { FiEdit2 } from 'react-icons/fi';
import { juzOfPage } from '../../data/juzRanges';
import { SURAH_PAGES } from '../../data/surahPages';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { useAuth } from '../../hooks/useAuth';
import { useFmtNum } from '../../hooks/useFmtNum';
import { holdPrefetch, resumePrefetch } from '../../services/pagePrefetch';
import { loginPathFor } from '../../utils/returnTo';
import MushafZoomControl from '../MushafZoomControl';
import Button from '../ui/Button';
import Modal from '../ui/Modal';
import Switch from '../ui/Switch';
import Bookmarks from './Bookmarks';
import GoTo from './GoTo';
import Marks from './Marks';
import Practice from './Practice';
import { RecitationSettings } from './RecitationSettings';

// Everything around the page that is not the bar: the way around, the bookmarks, working on the
// page, and what was marked. Beside the page from lg; below it, in two sheets.

const surahOfPage = (page) => SURAH_PAGES.find((s) => s.start <= page && page <= s.end)?.number;

function WayAround() {
  const fmtNum = useFmtNum();
  const { layout: { isWide, closeSheet }, nav, content, search } = useReaderContext();
  const { currentPage, goToPage } = nav;
  return (
    <GoTo
      compact={!isWide}
      page={currentPage}
      maxPage={nav.maxPage}
      juz={juzOfPage(currentPage)}
      surah={content.verses[0]?.surahNumber ?? surahOfPage(currentPage)}
      visiblePages={nav.visiblePages}
      fmtNum={fmtNum}
      onNext={nav.goNext}
      onPrev={nav.goPrev}
      onGo={(page) => { goToPage(page); closeSheet(); }}
      onNudge={goToPage}
      onScrubbing={(on) => (on ? holdPrefetch() : resumePrefetch())}
      input={nav.pageInput}
      onInput={nav.setPageInput}
      onSubmit={() => { nav.commitPageInput(); closeSheet(); }}
      onSearch={() => { closeSheet(); search.open(); }}
      onRecent={({ page }) => { goToPage(page); closeSheet(); }}
      onMoreRecent={() => { closeSheet(); search.open({ fresh: true }); }}
      view={nav.view}
      onView={isWide ? nav.setViewMode : undefined}
    />
  );
}

// Signed out: one nudge in place of everything that belongs to an account. Not for a reader whose
// session only could not be checked: they ARE signed in, and the bar above the page says so.
function SignInNudge() {
  const { t } = useTranslation();
  const location = useLocation();
  const { user, loading, sessionError } = useAuth();
  if (user || loading || sessionError) return null;
  return (
    <div className="rounded-xl bg-subtle p-4">
      <p className="text-ui font-semibold text-ink">{t('library.signedOut.title')}</p>
      <p className="mt-1 text-sm text-ink-2">{t('library.signedOut.body')}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" to={loginPathFor(location)}>{t('library.signedOut.signIn')}</Button>
        <Button size="sm" variant="ghost" to="/register">{t('library.signedOut.register')}</Button>
      </div>
    </div>
  );
}

function BookmarkList() {
  const fmtNum = useFmtNum();
  const { signedIn, layout: { closeSheet }, nav, bookmarks } = useReaderContext();
  if (!signedIn) return null;
  return <Bookmarks bm={bookmarks} targetPage={nav.activePage} onGo={(page) => { nav.goToPage(page); closeSheet(); }} fmtNum={fmtNum} />;
}

function PracticePart() {
  const { t } = useTranslation();
  const { signedIn, layout, selection, selfTest, marking, methodTicks, setGuideOpen } = useReaderContext();
  const { closeSheet } = layout;
  // The seven steps are the ones of the full guide (HowToMemorizeModal).
  const steps = t('howTo.steps', { returnObjects: true });
  return (
    <Practice
      selfTest={selfTest.style}
      onSelfTest={(style) => { selfTest.setStyle(style); closeSheet(); }}
      canDraw={signedIn}
      steps={Array.isArray(steps) ? steps : []}
      checkedSteps={methodTicks.ticked}
      onToggleStep={methodTicks.toggle}
      onFullGuide={() => { closeSheet(); setGuideOpen(true); }}
      canMark={signedIn}
      // The pick is let go, so that its actions can't come up while the taps mean something else.
      onMarkVerses={() => { closeSheet(); selection.setVerseKey(null); marking.start(); }}
      timerOpen={layout.timerOpen}
      onTimerOpen={layout.setTimerOpen}
    />
  );
}

function MarkedParts() {
  const fmtNum = useFmtNum();
  const { signedIn, names, layout: { closeSheet }, nav, annotations, marks, markedPages } = useReaderContext();
  if (!signedIn) return null;
  return (
    <Marks
      pages={annotations.summary}
      pagesFailed={annotations.summaryFailed}
      onRetryPages={annotations.loadSummary}
      onPage={(page) => { markedPages.jump(page); closeSheet(); }}
      onStep={markedPages.step}
      hard={annotations.hard}
      hardFailed={annotations.hardFailed}
      onRetryHard={annotations.loadHard}
      hardLabel={names.hardItem}
      onHard={({ pageNumber }) => { nav.goToPage(pageNumber); closeSheet(); }}
      onRemoveHard={marks.removeHard}
      currentPage={nav.activePage}
      fmtNum={fmtNum}
    />
  );
}

export function ReaderPanel() {
  const { t } = useTranslation();
  return (
    <aside aria-label={t('library.sidebar.label')} data-keeps-selection className="reader-panel reader-panel--start sticky top-0 h-dvh w-80 shrink-0 pt-16 bg-surface border-e border-line">
      <div className="h-full overflow-y-auto overscroll-contain px-5 pt-5 pb-8 space-y-6">
        <WayAround />
        <SignInNudge />
        <BookmarkList />
        <PracticePart />
        <MarkedParts />
      </div>
    </aside>
  );
}

function ToolsSheet() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { signedIn, layout: { closeSheet }, nav, stage: { zoom }, marksVisible, setMarksVisible, drawing } = useReaderContext();
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-ui font-medium text-ink">{t('library.zoom.group')}</p>
        <MushafZoomControl inline zoom={zoom} fmtNum={fmtNum} />
      </div>
      {signedIn && (
        <>
          <Switch label={t('library.annotations.showAll')} checked={marksVisible} onChange={setMarksVisible} />
          <Button variant="secondary" icon={FiEdit2} className="w-full" onClick={() => { closeSheet(); drawing.start(nav.activePage); }}>{t('library.draw.enter')}</Button>
        </>
      )}
      <PracticePart />
      <MarkedParts />
    </div>
  );
}

export function ReaderSheets() {
  const { t } = useTranslation();
  const { layout: { sheet, closeSheet } } = useReaderContext();
  return (
    <>
      <Modal open={sheet === 'goto'} onClose={closeSheet} title={t('library.search.goTo')}>
        <div className="space-y-6"><WayAround /><SignInNudge /><BookmarkList /></div>
      </Modal>
      <Modal open={sheet === 'audio'} onClose={closeSheet} title={t('library.audio.settings')}><RecitationSettings /></Modal>
      <Modal open={sheet === 'tools'} onClose={closeSheet} title={t('library.tools.title')}><ToolsSheet /></Modal>
    </>
  );
}
