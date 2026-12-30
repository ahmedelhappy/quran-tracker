import { useTranslation } from 'react-i18next';
import { FiPause, FiPlay, FiSkipBack, FiSkipForward } from 'react-icons/fi';
import { TOTAL_AYAHS } from '../../../data/quran';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import IconButton from '../../ui/IconButton';

function PlayIcon({ isPlaying, isBuffering }) {
  if (isPlaying && isBuffering) {
    return <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" aria-hidden="true" />;
  }
  return isPlaying
    ? <FiPause className="w-5 h-5" aria-hidden="true" />
    : <FiPlay className="w-5 h-5 ms-0.5" aria-hidden="true" />;
}

// The recitation's buttons. They run left to right in both languages, like every player's.
export default function Transport() {
  const { t } = useTranslation();
  const { content, recitation } = useReaderContext();
  const { playingOrd, isPlaying, buffering } = recitation;
  return (
    <div dir="ltr" className="flex items-center gap-0.5 shrink-0">
      <IconButton
        icon={FiSkipBack}
        iconClassName="w-4 h-4"
        label={t('tooltips.prevVerse')}
        onClick={() => recitation.step(-1)}
        disabled={!content.isReady || playingOrd === 1}
      />
      <IconButton
        variant="solid"
        size="lg"
        className="rounded-full!"
        label={t(isPlaying ? 'tooltips.pause' : 'tooltips.play')}
        onClick={recitation.togglePlay}
        disabled={!content.isReady}
      >
        <PlayIcon isPlaying={isPlaying} isBuffering={buffering} />
      </IconButton>
      <IconButton
        icon={FiSkipForward}
        iconClassName="w-4 h-4"
        label={t('tooltips.nextVerse')}
        onClick={() => recitation.step(1)}
        disabled={!content.isReady || playingOrd === TOTAL_AYAHS}
      />
    </div>
  );
}
