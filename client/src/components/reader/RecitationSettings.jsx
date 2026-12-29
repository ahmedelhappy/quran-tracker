import { useEffect, useEffectEvent, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { useFmtNum } from '../../hooks/useFmtNum';
import AudioSettings from './AudioSettings';

// The recitation's settings, tied to the reader's recitation.
export function RecitationSettings() {
  const fmtNum = useFmtNum();
  const { layout, selection, recitation, pickSpan } = useReaderContext();
  const { repeat, setRepeat } = recitation;
  return (
    <AudioSettings
      compact={!layout.isWide}
      fmtNum={fmtNum}
      reciter={recitation.reciter}
      onReciter={recitation.setReciter}
      speed={recitation.rate}
      onSpeed={recitation.setRate}
      pause={recitation.pauseStyle}
      onPause={recitation.setPauseStyle}
      repeat={{
        mode: repeat.mode,
        // While a passage repeats, it IS what is picked on the page.
        onMode: (mode) => {
          setRepeat({ mode });
          selection.setSpan(mode === 'range' ? { startOrd: repeat.start, endOrd: repeat.end } : null);
        },
        verse: repeat.verse,
        onVerse: (verse) => setRepeat({ verse }),
        start: repeat.start,
        end: repeat.end,
        onRange: pickSpan,
        inRange: repeat.each,
        onInRange: (each) => setRepeat({ each }),
        whole: repeat.whole,
        onWhole: (whole) => setRepeat({ whole }),
        onPlay: () => {
          layout.closeSheet();
          recitation.playPassage(repeat.start, repeat.end);
        },
      }}
    />
  );
}

// The same on a computer: a small window over the bar. It takes focus as it opens, so that Tab goes
// on into it, and goes away on a press anywhere else. By a listener rather than a backdrop, which
// would eat that press and make every first click on the page a wasted one.
export function RecitationMenu({ onClose }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => { ref.current.focus({ preventScroll: true }); }, []);

  const closeFrom = useEffectEvent((e) => {
    // The button that opens it, and the list of reciters it opens in turn, are part of it.
    if (ref.current.contains(e.target) || e.target.closest?.('[data-audio-toggle], [data-reciter-panel]')) return;
    onClose();
  });
  useEffect(() => {
    const listener = (e) => closeFrom(e);
    document.addEventListener('pointerdown', listener, true);
    return () => document.removeEventListener('pointerdown', listener, true);
  }, []);

  // From anywhere inside, with focus back on its button, and without the reader's own Escape
  // running too (M-12).
  const onKeyDown = (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    const bar = ref.current.parentElement;
    onClose();
    (bar.querySelector('[data-audio-toggle]') ?? bar.querySelector('button'))?.focus();
  };
  return (
    <div
      ref={ref}
      role="dialog"
      tabIndex={-1}
      aria-label={t('library.audio.settings')}
      data-scrolls
      onKeyDown={onKeyDown}
      className="absolute bottom-full mb-2 end-0 z-40 w-[26rem] max-h-[calc(100dvh-10rem)] overflow-y-auto bg-surface rounded-2xl border border-line shadow-float p-5"
    >
      <RecitationSettings />
    </div>
  );
}
