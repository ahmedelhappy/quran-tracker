import { useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FiInfo } from 'react-icons/fi';
import { useDelay } from '../hooks/useDelay';
import { useEscape } from '../hooks/useDismiss';
import { usePlacement } from '../hooks/usePlacement';
import { isFocusVisible } from '../utils/focusVisible';
import { MARGIN } from '../utils/placement';

const GAP = 6;     // px
const WIDTH = 260;
// The pointer may cross the gap into the bubble (to select a long text, or to read it) without it vanishing.
const CLOSE_DELAY = 150; // ms

// The three ways it opens, so that the text is never lost: a mouse over it, the keyboard's focus on it, and a
// click or a tap, which PINS it until a second one, a tap elsewhere or Escape. Phones have no hover, so a tap
// is their way in.
function useHint(buttonRef) {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const delay = useDelay();
  const skipsFocusRef = useRef(false);
  const isOpen = isPinned || isHovered || isFocused;

  const close = () => {
    setIsPinned(false);
    setIsHovered(false);
    setIsFocused(false);
  };
  // However it was opened. The focus goes back to the button without opening it again.
  useEscape(() => {
    close();
    if (!isPinned && !isFocused) return;
    skipsFocusRef.current = true;
    buttonRef.current.focus();
    skipsFocusRef.current = false;
  }, isOpen);

  const enter = () => {
    delay.cancel();
    setIsHovered(true);
  };
  return {
    isOpen, isPinned, close,
    // For the button and the bubble alike.
    hover: {
      onPointerEnter: (e) => { if (e.pointerType !== 'touch') enter(); },
      onPointerLeave: (e) => { if (e.pointerType !== 'touch') delay.start(() => setIsHovered(false), CLOSE_DELAY); },
    },
    press: {
      onClick: () => (isPinned ? close() : setIsPinned(true)),
      // A tap focuses the button too, and is a click already.
      onFocus: (e) => { if (!skipsFocusRef.current && isFocusVisible(e.currentTarget)) setIsFocused(true); },
      onBlur: () => { setIsFocused(false); setIsPinned(false); },
    },
  };
}

function Bubble({ anchorRef, text, ...rest }) {
  const ref = useRef(null);
  const place = usePlacement(anchorRef, ref, { side: 'bottom', gap: GAP, content: text });
  return (
    <div
      ref={ref}
      role="tooltip"
      {...rest}
      style={{
        position: 'fixed',
        top: place?.top ?? -9999,
        left: place?.left ?? -9999,
        width: Math.min(WIDTH, window.innerWidth - MARGIN * 2),
        zIndex: 999,
      }}
      className={`rounded-xl bg-surface border border-line shadow-float px-3.5 py-2.5 text-caption leading-relaxed text-ink-2 text-start whitespace-normal normal-case tracking-normal font-normal transition-opacity duration-100 ${
        place ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {text}
    </div>
  );
}

// The app's one way to EXPLAIN something: a small "ⓘ" whose text opens beside it. For what a newcomer may not
// know (Juz, Muraja'ah, tafsir…), what a setting does, and lists of shortcuts: never for what someone needs in
// order to act, which stays in sight. Tooltip NAMES icon buttons.
//
//   label   what it explains ("Daily goal"). The button is called "About daily goal", so that it never shares
//           its name with the field or the heading beside it.
//
// While it is open the button is described by the bubble, so that a screen reader reads the text on focus. The
// bubble is portalled with a fixed position, so that no parent clips it.
export default function InfoHint({ text, label, className = '', size = 'sm' }) {
  const { t } = useTranslation();
  const id = useId();
  const buttonRef = useRef(null);
  const { isOpen, isPinned, close, hover, press } = useHint(buttonRef);
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        {...hover}
        {...press}
        aria-label={label ? t('hints.about', { topic: label }) : t('hints.moreInfo')}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? id : undefined}
        // 24 px to aim at (WCAG 2.5.8) around a 14 px mark, and 44 px for a finger through the pseudo-element,
        // which takes no room in the line.
        className={`relative inline-flex items-center justify-center w-6 h-6 rounded-full hover:text-brand-ink hover:bg-brand-soft transition-colors align-middle shrink-0 pointer-coarse:before:absolute pointer-coarse:before:-inset-2.5 pointer-coarse:before:content-[''] ${isOpen ? 'text-brand-ink' : 'text-muted'} ${className}`}
      >
        <FiInfo className={size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5'} aria-hidden="true" />
      </button>
      {isOpen && createPortal(
        <>
          {/* Only for a PINNED one: under a bubble opened by hovering it would sit beneath the pointer, and
              close it at once. */}
          {isPinned && <div className="fixed inset-0 z-[998]" onClick={close} aria-hidden="true" />}
          <Bubble id={id} anchorRef={buttonRef} text={text} {...hover} />
        </>,
        document.body,
      )}
    </>
  );
}
