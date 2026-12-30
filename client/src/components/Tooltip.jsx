import { cloneElement, isValidElement, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDelay } from '../hooks/useDelay';
import { usePlacement } from '../hooks/usePlacement';
import { isFocusVisible } from '../utils/focusVisible';
import { listen } from '../utils/listen';

const GAP = 8;            // px between the element and the bubble
const OPEN_DELAY = 400;   // ms a mouse rests on the element first
const STAY_WARM = 400;    // ms after one closes during which the next opens at once
const CLOSE_DELAY = 120;  // ms to cross the gap onto the bubble
const ARROW_INSET = 8;    // px from the bubble's corners

// Off the screen until it is measured.
const HIDDEN = { top: -9999, left: -9999 };

const shared = { hide: null, closedAt: -STAY_WARM }; // the one that is up, and when the last one went

// Whether it is up, and what brings it up and puts it away. One is up at a time, and a mouse only passing over
// a row of buttons sets none of them off.
function useTooltip() {
  const [isOpen, setIsOpen] = useState(false);
  const delay = useDelay();
  const hide = useCallback(() => {
    delay.cancel();
    setIsOpen(false);
  }, [delay]);
  const show = () => {
    delay.cancel();
    if (shared.hide !== hide) shared.hide?.();
    shared.hide = hide;
    setIsOpen(true);
  };
  useEffect(() => {
    if (!isOpen) return undefined;
    // Not spent: the same press may still close the dialog that the element is in.
    const stopListening = listen(window, { keydown: (e) => { if (e.key === 'Escape') hide(); } }, true);
    return () => {
      stopListening();
      shared.closedAt = performance.now();
      if (shared.hide === hide) shared.hide = null;
    };
  }, [isOpen, hide]);

  // The bubble counts as inside the element here (React follows the portal), so reaching it calls off the
  // closing.
  const enter = () => {
    delay.cancel();
    if (isOpen) return;
    const isWarm = shared.hide !== null || performance.now() - shared.closedAt < STAY_WARM;
    delay.start(show, isWarm ? 0 : OPEN_DELAY);
  };
  return {
    isOpen,
    handlers: {
      onPointerEnter: (e) => { if (e.pointerType !== 'touch') enter(); },
      onPointerLeave: (e) => { if (e.pointerType !== 'touch') delay.start(hide, CLOSE_DELAY); },
      onPointerDown: hide,
      onFocus: (e) => { if (isFocusVisible(e.target)) show(); },
      onBlur: hide,
    },
  };
}

function Bubble({ anchorRef, label, side }) {
  const ref = useRef(null);
  const place = usePlacement(anchorRef, ref, { side, gap: GAP, content: label });
  // A frame after it has its place, so that it fades in there.
  const [isVisible, setIsVisible] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsVisible(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const { top, left } = place ?? HIDDEN;
  return (
    <span
      ref={ref}
      data-tooltip
      aria-hidden="true"
      onClick={(e) => e.stopPropagation()}
      style={{ position: 'fixed', top, left, zIndex: 9999 }}
      className={`max-w-[220px] rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium leading-snug text-canvas shadow-lg transition-opacity duration-150 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {label}
      <span
        className="absolute w-2 h-2 rotate-45 bg-ink"
        style={{
          left: place ? Math.max(ARROW_INSET, Math.min(place.centre, 220 - ARROW_INSET)) - 4 : '50%',
          [place?.isAbove ? 'bottom' : 'top']: -4,
        }}
      />
    </span>
  );
}

// The NAME of an icon button, shown on hover and on keyboard focus.
//
//   <Tooltip label={t('tooltips.play')}><button>…</button></Tooltip>
//
// By mouse and by keyboard only. A tap on a touch screen fires mouse events too and focuses the button, which
// used to leave the bubble stuck over the screen; the pointer's type and :focus-visible tell those apart. To
// EXPLAIN something, on touch as well, there is InfoHint.
//
// What shows on hover and focus has to be possible to put away and to point at (WCAG 1.4.13): Escape hides it,
// and the pointer can move onto the bubble.
//
// A touch screen has no hover, so the element ALWAYS gets the label as its accessible name too, unless it has
// one. The bubble only repeats that for the eye, and is hidden from screen readers. It is portalled with a
// fixed position, so that no parent clips it.
export default function Tooltip({ label, children, placement = 'top', className = '', suppressed = false }) {
  const ref = useRef(null);
  const { isOpen, handlers } = useTooltip();
  if (!isValidElement(children)) return children;
  const name = typeof label === 'string' ? label : undefined;
  return (
    <span ref={ref} className={`inline-flex ${className}`} {...handlers}>
      {cloneElement(children, { 'aria-label': children.props['aria-label'] ?? name })}
      {isOpen && !suppressed && label && createPortal(<Bubble anchorRef={ref} label={label} side={placement} />, document.body)}
    </span>
  );
}
