import { useTranslation } from 'react-i18next';
import { TOTAL_AYAHS } from '../../data/quran';
import { ordOfKey } from '../../utils/verseIndex';
import { useReaderContext } from './readerContext';

// What can be done with what is picked, a verse or a run of them, in one shape for the bars that draw it
// (components/reader/actions):
//
//   title
//   play       { isPlaying, label, onPress, onPauseOther: while ANOTHER verse is being recited, its pause }
//   steps      { isFirst, isLast, onStep(-1 | 1) }, or null for a run
//   onRepeat   how often a run is repeated; none for a verse
//   tafsir     { label, onPress }
//   marks      null without an account, else
//     { isBusy, onRetry: when they could not be read,
//       colors: { yellow: cover, … }, isColored, onColor(key), onClear: takes every colour off a run,
//       note: { isThere, onPress }, or null for a run, since a note belongs to one verse,
//       hard: { cover, label, onPress } }
//
// A cover is 'all', 'some' (a run can be marked in part) or 'none'.

const coverOf = (isMarked) => (isMarked ? 'all' : 'none');

export function useVerseActions() {
  const { t } = useTranslation();
  const {
    signedIn, names, recitation, picked: { verse }, marking, annotations, marks, note, tafsir, stepVerse,
  } = useReaderContext();
  const { verseKey, page } = verse;
  const ord = ordOfKey(verseKey);
  const isPlaying = recitation.isPlaying && recitation.playingOrd === ord;
  const color = marks.find(page, 'highlight', verseKey)?.color;
  const isHard = !!marks.find(page, 'hard', verseKey);
  return {
    title: names.verse(verse),
    play: {
      isPlaying,
      label: t(isPlaying ? 'tooltips.pause' : 'tooltips.playFromHere'),
      onPress: () => recitation.toggleVerse(ord),
      onPauseOther: recitation.isPlaying && !isPlaying ? recitation.togglePlay : null,
    },
    steps: { isFirst: ord === 1, isLast: ord === TOTAL_AYAHS, onStep: stepVerse },
    tafsir: { label: t('tooltips.verseTafsir'), onPress: () => tafsir.openOnVerse(verseKey) },
    marks: signedIn && !marking.on ? {
      isBusy: marks.saving || !annotations.isKnown(page),
      colors: color ? { [color]: 'all' } : {},
      isColored: !!color,
      onColor: (key) => marks.pressColor(page, verseKey, key),
      note: { isThere: !!marks.find(page, 'note', verseKey), onPress: () => note.open(page, verseKey) },
      hard: {
        cover: coverOf(isHard),
        label: t(isHard ? 'library.annotations.unmarkHard' : 'library.annotations.markHard'),
        onPress: () => marks.toggleHard(page, verseKey),
      },
    } : null,
  };
}

// Playing a run is the repeated passage aimed at it, with the counts the settings hold. Pressed while that is
// what plays, it pauses, and goes on again.
const usePlayRun = ({ startOrd, endOrd }) => {
  const { recitation } = useReaderContext();
  const { repeat, playingOrd } = recitation;
  const isAimedAtIt = repeat.mode === 'range' && repeat.start === startOrd && repeat.end === endOrd;
  const isLoaded = isAimedAtIt && playingOrd >= startOrd && playingOrd <= endOrd;
  const isPlaying = isLoaded && recitation.isPlaying;
  const onPress = () => {
    if (isPlaying) recitation.pause();
    else if (isLoaded) recitation.resume();
    else recitation.playPassage(startOrd, endOrd);
  };
  return { isPlaying, onPress };
};

export function useRunActions() {
  const { t } = useTranslation();
  const { signedIn, names, layout, picked: { span }, marking, marks, spanMarks, tafsir } = useReaderContext();
  const { isPlaying, onPress } = usePlayRun(span);
  const { colors = {}, hard = 'none' } = spanMarks.marks ?? {}; // null until they are known
  return {
    title: t('library.span.label', { range: names.span(span), verses: names.verses(span.endOrd - span.startOrd + 1) }),
    play: { isPlaying, label: t(isPlaying ? 'tooltips.pause' : 'library.span.play'), onPress, onPauseOther: null },
    steps: null,
    onRepeat: () => layout.setSheet('audio'),
    tafsir: { label: t('library.span.tafsir'), onPress: tafsir.openOnSpan },
    marks: signedIn && !marking.on ? {
      isBusy: marks.saving || !spanMarks.marks,
      onRetry: spanMarks.failed ? spanMarks.retry : null,
      colors,
      isColored: Object.values(colors).some((cover) => cover !== 'none'),
      onColor: spanMarks.pressColor,
      onClear: () => spanMarks.pressColor(null),
      note: null,
      hard: {
        cover: hard,
        label: t(hard === 'all' ? 'library.span.unmarkHard' : 'library.span.markHard'),
        onPress: spanMarks.toggleHard,
      },
    } : null,
  };
}
