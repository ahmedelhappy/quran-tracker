import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { usePressOutside } from '../../../hooks/useDismiss';
import RecitationSettings from './RecitationSettings';

// The recitation's settings on a computer: a small window over the bar. It takes focus as it opens, so that Tab
// goes on into it, and goes away on a press anywhere else.
export default function RecitationMenu({ onClose }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  useEffect(() => { ref.current.focus({ preventScroll: true }); }, []);
  usePressOutside([ref], (e) => {
    // The button that opens it, and the list of reciters it opens in turn, are part of it.
    if (!e.target.closest?.('[data-audio-toggle], [data-reciter-panel]')) onClose();
  });

  // From anywhere inside, with focus back on its button, and without the reader's own Escape running too
  // (M-12).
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
