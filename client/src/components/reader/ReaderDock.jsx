import { useTranslation } from 'react-i18next';
import { FiSliders } from 'react-icons/fi';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { useFmtNum } from '../../hooks/useFmtNum';
import { getReciter } from '../../services/quranApi';
import { TOTAL_AYAHS } from '../../utils/verseIndex';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import { DrawingTools } from './DrawMenu';
import PickActions from './PickActions';
import { CompactBar, WideBar } from './ReaderBar';
import { RecitationMenu } from './RecitationSettings';
import TestBar from './TestBar';

const DOCK = { 'data-tour': 'lib-audio', 'data-keeps-selection': true };

// "Verse 2 of 5, time 1 of 3, pass 1 of 3" while a passage repeats, else null. Hearing one verse a
// third time, there is no other way to tell the first pass from the last.
function useProgress({ repeat, playingOrd }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  if (repeat.mode !== 'range' || playingOrd == null || playingOrd < repeat.start || playingOrd > repeat.end) return null;
  const count = (n) => (n === Infinity ? '∞' : fmtNum(n));
  return t(repeat.each === 1 ? 'library.audio.rangeProgress' : 'library.audio.rangeProgressRep', {
    verse: fmtNum(playingOrd - repeat.start + 1),
    total: fmtNum(repeat.end - repeat.start + 1),
    rep: fmtNum(repeat.said + 1),
    reps: count(repeat.each),
    pass: fmtNum(repeat.passes + 1),
    passes: count(repeat.whole),
  });
}

// The recitation, in the shape both bars take.
function usePlayer() {
  const { t } = useTranslation();
  const { names, content, recitation } = useReaderContext();
  const { playingOrd } = recitation;
  const progress = useProgress(recitation);
  const reciter = getReciter(recitation.reciter);
  return {
    playing: recitation.isPlaying,
    buffering: recitation.buffering,
    active: playingOrd != null,
    disabled: content.loading || content.hasFailed || content.verses.length === 0,
    atStart: playingOrd === 1,
    atEnd: playingOrd === TOTAL_AYAHS,
    failed: recitation.failed,
    status: playingOrd == null ? t('library.listen') : names.ord(playingOrd),
    detail: progress ?? (names.isArabic ? reciter.nameAr : reciter.nameEn),
    counting: progress != null,
    onToggle: recitation.togglePlay,
    onPrev: () => recitation.step(-1),
    onNext: () => recitation.step(1),
    onRetry: recitation.resume,
    onStop: recitation.stop,
  };
}

// Picking the two ends of the verses to mark takes the bar over until it is done or called off.
function MarkBar() {
  const { t } = useTranslation();
  const { marking } = useReaderContext();
  const prompt = t(marking.first ? 'library.markVerses.tapLast' : 'library.markVerses.tapFirst');
  return (
    <div className="grow flex items-center justify-between gap-3 min-h-12 ps-2">
      <p role="status" className="text-sm font-medium text-ink">{marking.saving ? t('common.loading') : prompt}</p>
      <Button variant="secondary" size="sm" onClick={marking.cancel} disabled={marking.saving}>{t('common.cancel')}</Button>
    </div>
  );
}

// What a page being tested needs: above the page on a computer, in the bar on a phone.
export function SelfTestBar({ className }) {
  const { t } = useTranslation();
  const { layout, selfTest, picking } = useReaderContext();
  const { style } = selfTest;
  const hides = style === 'hide';
  const cue = style === 'cover' && !layout.canHover ? 'coverTouch' : style;
  return (
    <TestBar
      className={className}
      hint={t(picking.isTestingInk ? 'library.selfTest.hint.hideDrawing' : `library.selfTest.cue.${cue}`)}
      revealed={selfTest.started}
      onShowAll={hides ? selfTest.revealAll : undefined}
      onHideAll={hides ? selfTest.hideAll : undefined}
      onStop={() => selfTest.setStyle('off')}
    />
  );
}

// The one bar at the bottom of the window. It holds one set of controls at a time: the marking of
// verses, what is picked, or the recitation and the way around (ReaderBar).
export function WideDock() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { layout, stage: { barRef, zoom }, recitation, marking, picked, tafsir } = useReaderContext();
  const player = usePlayer();
  const settingsOpen = layout.sheet === 'audio';
  const settings = (
    <IconButton
      data-audio-toggle
      icon={FiSliders}
      active={settingsOpen || recitation.repeat.mode !== 'off'}
      label={t('library.audio.settings')}
      aria-expanded={settingsOpen}
      onClick={() => layout.setSheet(settingsOpen ? null : 'audio')}
    />
  );
  const controls = () => {
    if (marking.on) return <MarkBar />;
    if (picked.hasActions && !picked.menuShown) return <PickActions layout="bar" />;
    return (
      <WideBar
        player={player}
        zoom={zoom}
        fmtNum={fmtNum}
        panelOpen={layout.panelShown}
        onPanel={layout.togglePanel}
        onTimer={() => { layout.setSidebar(true); layout.setTimerOpen(true); }}
        settings={settings}
        tafsirOpen={tafsir.isOpen}
        onTafsir={tafsir.toggle}
      />
    );
  };
  return (
    <div
      ref={barRef}
      {...DOCK}
      className="relative w-full max-w-[720px] mx-auto min-h-[60px] ps-2 pe-3 bg-surface border border-line rounded-2xl shadow-float flex items-center gap-1"
    >
      {controls()}
      {settingsOpen && <RecitationMenu onClose={layout.closeSheet} />}
    </div>
  );
}

// A phone's is the same, with the drawing tools too: there is no pencil on its page to hang them on.
export function CompactDock() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { names, layout, nav, content, stage: { barRef }, recitation, marking, drawing, selfTest, picked } = useReaderContext();
  const player = usePlayer();
  const controls = () => {
    if (marking.on) return <MarkBar />;
    if (drawing.isOn) return <DrawingTools docked />;
    return (
      <>
        {selfTest.concealing && <SelfTestBar className="justify-between ps-2 pt-1 min-h-11" />}
        {picked.hasActions ? <PickActions layout="docked" /> : (
          <CompactBar
            player={player}
            onSettings={() => layout.setSheet('audio')}
            repeating={recitation.repeat.mode !== 'off'}
            place={{ name: placeName({ names, nav, content }), page: fmtNum(nav.currentPage), separator: names.separator }}
            placeLabel={t('library.search.goTo')}
            onPlace={() => layout.setSheet('goto')}
            onNext={nav.goNext}
            onPrev={nav.goPrev}
            atLast={nav.atLast}
            atFirst={nav.atFirst}
            onTools={() => layout.setSheet('tools')}
          />
        )}
      </>
    );
  };
  return (
    <div ref={barRef} {...DOCK} className="reader-bar fixed inset-x-0 bottom-(--tabbar) z-30 bg-surface border-t border-line">
      <div className="max-w-xl mx-auto px-2">{controls()}</div>
    </div>
  );
}

// The surahs on the page: from what is on it, or from the table while it is on its way.
const placeName = ({ names, nav, content }) => {
  const [first] = content.pages;
  const isDrawn = first?.page === nav.currentPage && first.verses.length > 0;
  return isDrawn ? names.surahsOf(first.verses) : names.surahsOfPage(nav.currentPage);
};
