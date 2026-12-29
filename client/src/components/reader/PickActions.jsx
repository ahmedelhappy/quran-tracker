import { useTranslation } from 'react-i18next';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { ordOfKey, TOTAL_AYAHS } from '../../utils/verseIndex';
import VerseActions from './VerseActions';

function OneVerse(props) {
  const { t } = useTranslation();
  const { signedIn, names, recitation, picked, marking, annotations, marks, note, tafsir, stepVerse } = useReaderContext();
  const { verseKey, page } = picked.verse;
  const ord = ordOfKey(verseKey);
  const isRecited = recitation.isPlaying && recitation.playingOrd === ord;
  const color = marks.find(page, 'highlight', verseKey)?.color;
  const isHard = !!marks.find(page, 'hard', verseKey);
  return (
    <VerseActions
      title={names.verse(picked.verse)}
      playing={isRecited}
      playLabel={t(isRecited ? 'tooltips.pause' : 'tooltips.playFromHere')}
      onPlay={() => recitation.toggleVerse(ord)}
      onPauseOther={recitation.isPlaying && !isRecited ? recitation.togglePlay : undefined}
      onPrev={() => stepVerse(-1)}
      onNext={() => stepVerse(1)}
      atStart={ord === 1}
      atEnd={ord === TOTAL_AYAHS}
      tafsirLabel={t('tooltips.verseTafsir')}
      onTafsir={() => tafsir.openOnVerse(verseKey)}
      annotate={signedIn && !marking.on}
      busy={marks.saving || !annotations.isKnown(page)}
      colors={color ? { [color]: 'all' } : {}}
      onColor={(key) => marks.pressColor(page, verseKey, key)}
      note={!!marks.find(page, 'note', verseKey)}
      onNote={() => note.open(page, verseKey)}
      hard={isHard ? 'all' : 'none'}
      hardLabel={t(isHard ? 'library.annotations.unmarkHard' : 'library.annotations.markHard')}
      onHard={() => marks.toggleHard(page, verseKey)}
      {...props}
    />
  );
}

function RunOfVerses(props) {
  const { t } = useTranslation();
  const { signedIn, names, layout, recitation, picked, marking, marks, spanMarks, tafsir } = useReaderContext();
  const { startOrd, endOrd } = picked.span;
  const { repeat, playingOrd } = recitation;
  // Playing it is the repeated passage aimed at it, with the counts the settings hold. Pressed while
  // that is what plays, it pauses, and goes on again.
  const isLoaded = repeat.mode === 'range' && repeat.start === startOrd && repeat.end === endOrd
    && playingOrd >= startOrd && playingOrd <= endOrd;
  const isPlaying = isLoaded && recitation.isPlaying;
  const play = () => {
    if (isPlaying) recitation.pause();
    else if (isLoaded) recitation.resume();
    else recitation.playPassage(startOrd, endOrd);
  };
  const hard = spanMarks.marks?.hard;
  return (
    <VerseActions
      title={t('library.span.label', { range: names.span(picked.span), verses: names.verses(endOrd - startOrd + 1) })}
      playing={isPlaying}
      playLabel={t(isPlaying ? 'tooltips.pause' : 'library.span.play')}
      onPlay={play}
      tafsirLabel={t('library.span.tafsir')}
      onTafsir={tafsir.openOnSpan}
      onRepeat={() => layout.setSheet('audio')}
      annotate={signedIn && !marking.on}
      busy={marks.saving || !spanMarks.marks}
      colors={spanMarks.marks?.colors}
      onColor={spanMarks.pressColor}
      onClearColors={() => spanMarks.pressColor(null)}
      note={null}
      hard={hard}
      hardLabel={t(hard === 'all' ? 'library.span.unmarkHard' : 'library.span.markHard')}
      onHard={spanMarks.toggleHard}
      failed={spanMarks.failed}
      onRetry={spanMarks.retry}
      {...props}
    />
  );
}

// What can be done with the picked verse, or run of verses, in one of the three shapes that
// VerseActions has.
export default function PickActions(props) {
  const { picked, picking, menu: { actionsRef } } = useReaderContext();
  const Actions = picked.verse ? OneVerse : RunOfVerses;
  return <Actions ref={actionsRef} onClose={picking.close} {...props} />;
}
