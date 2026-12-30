import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight, FiChevronUp, FiHeadphones, FiSliders, FiX } from 'react-icons/fi';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import { useFmtNum } from '../../../hooks/useFmtNum';
import { TimerSummary } from '../../timer/TimerSummary';
import IconButton from '../../ui/IconButton';
import PickActions from '../actions/PickActions';
import { DrawingTools } from '../DrawMenu';
import MarkBar from './MarkBar';
import PlayStatus from './PlayStatus';
import SelfTestBar from './SelfTestBar';
import Transport from './Transport';

function RecitationLine() {
  const { t } = useTranslation();
  const { layout, recitation } = useReaderContext();
  return (
    <div className="flex items-center gap-1 pt-1.5">
      <Transport />
      <PlayStatus />
      <IconButton
        icon={FiSliders}
        active={recitation.repeat.mode !== 'off'}
        label={t('library.audio.settings')}
        onClick={() => layout.setSheet('audio')}
      />
      <IconButton icon={FiX} label={t('library.audio.stop')} onClick={recitation.stop} />
    </div>
  );
}

// Where the reader is, which opens the ways to go somewhere else. A long surah's name is cut short, the page's
// number never.
function PlaceButton() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { names, layout, nav } = useReaderContext();
  const surahs = names.surahsOfPage(nav.currentPage);
  return (
    <button
      type="button"
      data-tour="lib-nav"
      onClick={() => layout.setSheet('goto')}
      aria-haspopup="dialog"
      className="grow min-w-0 h-11 px-2 rounded-xl flex items-center justify-center gap-1.5 text-sm font-semibold text-ink hover:bg-subtle"
    >
      <span className="sr-only">{t('library.search.goTo')}</span>
      <bdi className="min-w-0 flex">
        <span className="truncate">{surahs}</span>
        <span className="shrink-0 whitespace-pre">{names.separator}{fmtNum(nav.currentPage)}</span>
      </bdi>
      <FiChevronUp className="w-4 h-4 shrink-0 text-muted" aria-hidden="true" />
    </button>
  );
}

function ToolsButton() {
  const { t } = useTranslation();
  const { layout } = useReaderContext();
  return (
    <button
      type="button"
      data-testid="reader-tools-open"
      data-tour="lib-tools"
      onClick={() => layout.setSheet('tools')}
      aria-haspopup="dialog"
      className="shrink-0 min-w-11 h-11 px-3 rounded-xl inline-flex flex-col items-center justify-center leading-tight text-sm font-semibold text-brand-ink hover:bg-brand-soft"
    >
      {/* A running time sits over the word, which leaves the page's name its room. */}
      <TimerSummary onlyLive plain />
      {t('library.tools.title')}
    </button>
  );
}

// The page and the way to turn it, with a line for the recitation above it only while there is one.
function PageControls() {
  const { t } = useTranslation();
  const { nav, content, recitation } = useReaderContext();
  const isRecitationOn = recitation.playingOrd != null;
  return (
    <>
      {isRecitationOn && <RecitationLine />}
      <div className="flex items-center gap-0.5 h-14">
        {/* Left is forward in the mushaf, in both languages. */}
        <div className="grow min-w-0 flex items-center" dir="ltr">
          <IconButton
            size="lg" icon={FiChevronLeft} label={t('library.nextPage')} tooltip={null}
            onClick={nav.goNext} disabled={nav.atLast}
          />
          <PlaceButton />
          <IconButton
            size="lg" icon={FiChevronRight} label={t('library.prevPage')} tooltip={null}
            onClick={nav.goPrev} disabled={nav.atFirst}
          />
        </div>
        {!isRecitationOn && (
          <IconButton
            size="lg" icon={FiHeadphones} label={t('library.listen')} tooltip={null}
            onClick={recitation.togglePlay} disabled={!content.isReady}
          />
        )}
        <ToolsButton />
      </div>
    </>
  );
}

// The bar at the bottom of a phone. Like a computer's (WideBar) it holds one set of controls at a time, the
// drawing tools among them: there is no pencil on a phone's page to hang those on.
export default function CompactBar() {
  const { stage: { barRef }, marking, drawing, selfTest, picked } = useReaderContext();
  const controls = () => {
    if (marking.on) return <MarkBar />;
    if (drawing.isOn) return <DrawingTools docked />;
    return (
      <>
        {selfTest.concealing && <SelfTestBar className="justify-between ps-2 pt-1 min-h-11" />}
        {picked.hasActions ? <PickActions layout="docked" /> : <PageControls />}
      </>
    );
  };
  return (
    <div
      ref={barRef}
      data-tour="lib-audio"
      data-keeps-selection
      className="reader-bar fixed inset-x-0 bottom-(--tabbar) z-30 bg-surface border-t border-line"
    >
      <div className="max-w-xl mx-auto px-2">{controls()}</div>
    </div>
  );
}
