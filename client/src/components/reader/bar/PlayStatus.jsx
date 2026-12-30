import { useTranslation } from 'react-i18next';
import { getReciter } from '../../../data/reciters';
import { useReaderContext } from '../../../hooks/reader/readerContext';

// 44 px for a finger, without room of its own in the line.
const REACH = "pointer-coarse:before:absolute pointer-coarse:before:-inset-x-2 pointer-coarse:before:-inset-y-2.5 pointer-coarse:before:content-['']";

const timesOf = (n) => (n === Infinity ? '∞' : n);

// "Verse 2 of 5, time 1 of 3, pass 1 of 3" while a passage repeats, else null. Hearing one verse a third time,
// there is no other way to tell the first pass from the last.
const repeatProgress = ({ repeat, playingOrd }, t) => {
  if (repeat.mode !== 'range' || playingOrd == null || playingOrd < repeat.start || playingOrd > repeat.end) return null;
  return t(repeat.each === 1 ? 'library.audio.rangeProgress' : 'library.audio.rangeProgressRep', {
    verse: playingOrd - repeat.start + 1,
    total: repeat.end - repeat.start + 1,
    rep: repeat.said + 1,
    reps: timesOf(repeat.each),
    pass: repeat.passes + 1,
    passes: timesOf(repeat.whole),
  });
};

// Retry plays the verse again, the same as pressing play: said here, so that the error is not a dead end (M-14).
function Failed({ onRetry }) {
  const { t } = useTranslation();
  return (
    <p role="alert" className="text-sm text-danger-ink">
      {t('library.audioError')}{' '}
      <button type="button" onClick={onRetry} className={`relative min-h-6 font-semibold underline underline-offset-2 ${REACH}`}>
        {t('common.retry')}
      </button>
    </p>
  );
}

// What is being recited, and by whom, or how far along a passage that repeats is. That is worth a second line; a
// reciter's name is not.
export default function PlayStatus() {
  const { t } = useTranslation();
  const { names, recitation } = useReaderContext();
  const { playingOrd } = recitation;
  const progress = repeatProgress(recitation, t);
  const reciter = getReciter(recitation.reciter);
  return (
    <div className="grow min-w-0 leading-tight">
      {recitation.failed ? <Failed onRetry={recitation.resume} /> : (
        <p className="truncate max-[360px]:whitespace-normal max-[360px]:line-clamp-2 text-sm font-medium text-ink">
          {playingOrd == null ? t('library.listen') : names.ord(playingOrd)}
        </p>
      )}
      <p data-testid="repeat-progress" className={`text-caption text-muted ${progress ? '' : 'truncate'}`}>
        {progress ?? (names.isArabic ? reciter.nameAr : reciter.nameEn)}
      </p>
    </div>
  );
}
