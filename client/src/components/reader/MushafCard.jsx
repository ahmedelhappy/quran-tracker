import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiAlertCircle } from 'react-icons/fi';
import { juzOfPage } from '../../data/juzRanges';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { mushafFontFamily } from '../../services/mushaf/pageFonts';
import { peekMushafPage } from '../../services/mushaf/pages';
import { pageMarks } from '../../utils/pageMarks';
import InkCanvas from '../mushaf/InkCanvas';
import MushafMarks from '../mushaf/MushafMarks';
import MushafPage from '../mushaf/MushafPage';
import TextNotes from '../mushaf/TextNotes';
import Flip from './Flip';
import { PageFoot, PageHead } from './PageFurniture';

const NO_MARKS = pageMarks([]);

// One page of the mushaf as a card, alone or as half of a spread: the surah and the Juz above the
// text and the page's number below it, like the print.
export default function MushafCard({ pageData }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const {
    signedIn, names, layout, nav, bookmarks, memorized, annotations, marks, marksVisible, setMarksVisible,
    marking, drawing, markedPages,
  } = useReaderContext();
  const { page } = pageData;
  const list = annotations.of(page);
  const own = useMemo(() => pageMarks(list), [list]);
  const share = memorized.partial.get(page);

  return (
    <div
      onClick={() => nav.setActivePage(page)}
      className={`mushaf-card flex-1 min-w-0 flex flex-col bg-paper rounded-xl sm:rounded-2xl overflow-hidden ${
        drawing.isOn ? 'ring-2 ring-brand is-annotating' : 'ring-1 ring-review-line'}`}
    >
      <div className="relative flex flex-col px-2 pt-1.5 pb-1 sm:px-4 sm:pt-2 sm:pb-1.5">
        <MarksNotice page={page} />
        <PageHead
          surah={names.surahsOf(pageData.verses)}
          juz={juzOfPage(page)}
          bookmarked={bookmarks.pages.has(page)}
          fmtNum={fmtNum}
          pencilRef={drawing.anchor === page ? drawing.pencilRef : undefined}
          tools={signedIn && layout.isWide ? {
            visible: marksVisible,
            onVisible: () => setMarksVisible((visible) => !visible),
            drawing: drawing.isOn,
            drawLabel: t(pencilLabel(drawing, page)),
            onDraw: () => drawing.pressPencil(page),
            disabled: marking.on,
          } : null}
        />
        {/* The page is a fixed size, scaled to fit the column. The turn happens INSIDE the frame, so
            the frame never moves. `.mushaf-canvas-frame` keeps a gutter around the canvas for the
            margin marks, which hang past the frame's border (MushafMarks, index.css). */}
        <div className="mushaf-canvas-frame">
          <div className="mushaf-canvas">
            <div className={`mushaf-frame${markedPages.pulsing === page ? ' is-anno-pulse' : ''}`}>
              <PageText pageData={pageData} marks={marksVisible || drawing.isOn ? own : null} />
              {/* Beside the text, not in it: its grid clips what overflows, and ink reaches into the
                  margins. */}
              <PageInk page={page} marks={own} />
              <MushafMarks pageData={pageData} outerEdge={page % 2 === 0 ? 'left' : 'right'} rubBefore={lastQuarterBefore(page)} />
            </div>
          </div>
        </div>
        <PageFoot
          page={page}
          fmtNum={fmtNum}
          memorized={signedIn ? {
            load: memorized.load,
            done: memorized.pages.has(page),
            pct: share == null ? null : Math.round(share * 100),
            saving: memorized.saving,
            onToggle: () => memorized.toggle(page),
            onRetry: memorized.retry,
          } : null}
          hard={signedIn ? {
            on: own.pageIsHard,
            disabled: marks.saving || marking.on || !annotations.isKnown(page),
            onToggle: () => marks.toggleHard(page),
          } : null}
        />
      </div>
    </div>
  );
}

const pencilLabel = ({ anchor, toolsOpen }, page) => {
  if (anchor !== page) return 'library.draw.enter';
  return toolsOpen ? 'library.draw.exit' : 'library.draw.showTools';
};

// The quarter the page before ends in: a new one that begins on this page's first verse is drawn by
// comparing the two. That page is in memory (usePageContent), or on screen beside this one.
const lastQuarterBefore = (page) => peekMushafPage(page - 1)?.verses?.at(-1)?.rubElHizb ?? null;

// This page's marks could not be read or, while drawing, are still on their way. It is said over the
// top margin, which moves nothing, and never shown as an empty page the reader could draw over.
function MarksNotice({ page }) {
  const { t } = useTranslation();
  const { signedIn, annotations, drawing } = useReaderContext();
  const failed = annotations.failedPages.has(page);
  if (!signedIn || !(failed || (drawing.isOn && !drawing.takesInk(page)))) return null;
  return (
    <div className="absolute inset-x-0 top-10 z-30 flex justify-center px-3 pointer-events-none">
      <div
        role={failed ? 'alert' : 'status'}
        className={`pointer-events-auto inline-flex items-center gap-2 rounded-2xl ps-3.5 pe-3 py-2 text-caption shadow-float border ${
          failed ? 'bg-danger-soft border-danger-line text-danger-ink' : 'bg-surface border-line text-ink-2'}`}
      >
        {failed
          ? <FiAlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          : <span className="block w-4 h-4 shrink-0 rounded-full border-2 border-current/25 border-t-current animate-spin" aria-hidden="true" />}
        <span>{t(failed ? 'library.annotations.pageLoadFailed' : 'library.draw.waitingForInk')}</span>
        {failed && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); annotations.load([page]); }}
            className="font-semibold underline underline-offset-2"
          >
            {t('common.retry')}
          </button>
        )}
      </div>
    </div>
  );
}

// `marks` is null while they are hidden: neither drawn nor there to press.
function PageText({ pageData, marks }) {
  const { t } = useTranslation();
  const { names, reduceMotion, nav, selection, recitation, selfTest, picked, picking, marking, note, search } = useReaderContext();
  const { page } = pageData;
  const { colorOf, noteVerses, hardVerses } = marks ?? NO_MARKS;
  return (
    <Flip flipKey={page} dir={nav.turnDir} animate={!reduceMotion}>
      <MushafPage
        pageData={pageData}
        fontFamily={mushafFontFamily(page)}
        selfTest={selfTest}
        reading={{
          selectedKey: selection.verseKey,
          playingKey: recitation.recitedKey,
          isInBand: picked.isInBand,
          hitOf: search.hitFor,
          nameOf: names.spoken,
          onSelect: picking.tap,
          onMenu: marking.on ? null : picking.showActions,
          onActionsKey: marking.on ? null : picking.showActionsFromKey,
          actionsHint: t('library.verseActionsKeyHint'),
        }}
        marks={{
          colorOf, noteVerses, hardVerses,
          noteLabel: t('library.annotations.noteIndicator'),
          onOpenNote: marking.on || !marks ? null : (verseKey) => note.open(page, verseKey),
        }}
      />
    </Flip>
  );
}

// While drawing, every page on screen shows its working copy; otherwise the drawing as it is saved.
function PageInk({ page, marks }) {
  const { marksVisible, drawing, picking, labels } = useReaderContext();
  const { tool, color, width, isOn, strokes, takesInk, draw } = drawing;
  const [editing, setEditing] = useState(null); // the text note being written
  const isActive = isOn && takesInk(page);
  if (!marksVisible && !isActive) return null;
  return (
    <>
      <InkCanvas
        strokes={(isOn && strokes[page]) || marks.ink}
        isActive={isActive}
        tool={tool}
        color={color}
        width={width}
        onChange={(next) => draw(page, next)}
        onPlaceText={(x, y) => setEditing({ x, y })}
        onSecondaryPress={picking.secondary}
      />
      <TextNotes
        notes={marks.texts}
        isActive={isActive}
        color={color}
        editing={editing}
        setEditing={setEditing}
        onCreate={(...note) => labels.create(page, ...note)}
        onUpdate={(id, changes) => labels.update(page, id, changes)}
        onDelete={(id) => labels.remove(page, id)}
        onRead={labels.read}
        onSecondaryPress={picking.secondary}
      />
    </>
  );
}
