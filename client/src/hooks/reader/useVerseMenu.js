import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Generous on purpose: right under the pointer it would hide the word just pressed, and opening
// upward it would sit on the line being looked at.
const GAP_BELOW = 34;
const GAP_ABOVE = 54;
const MARGIN = 8;

const between = (value, min, max) => Math.min(Math.max(value, min), max);

// Below the press in the top half of the window, above it in the bottom half, centred on it, and
// kept inside the window.
const placeBeside = (press, { width, height }) => ({
  x: between(press.x - width / 2, MARGIN, window.innerWidth - width - MARGIN),
  y: between(
    press.y < window.innerHeight / 2 ? press.y + GAP_BELOW : press.y - height - GAP_ABOVE,
    MARGIN, window.innerHeight - height - MARGIN,
  ),
});

// Where the menu of the picked verse goes, and focus into the actions for the keyboard.
//   shown   whether the actions are beside the verse; otherwise the bar has them
export function useVerseMenu({ shown, hasActions }) {
  const actionsRef = useRef(null); // the actions, wherever they are: the menu or the bar
  const pressRef = useRef(null);   // the last press on the page
  const [position, setPosition] = useState({ x: 0, y: 0 });
  // Counts every request for the menu, so that a second right-click places it again.
  const [asks, setAsks] = useState(0);
  const placedRef = useRef(0);
  const takesFocusRef = useRef(false);

  useEffect(() => {
    if (!takesFocusRef.current || !hasActions || !actionsRef.current) return;
    takesFocusRef.current = false;
    actionsRef.current.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  }, [hasActions, shown, asks]);

  useLayoutEffect(() => {
    if (!shown || placedRef.current === asks || !actionsRef.current) return;
    placedRef.current = asks;
    const middle = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    setPosition(placeBeside(pressRef.current ?? middle, actionsRef.current.getBoundingClientRect()));
  }, [shown, asks]);

  return {
    actionsRef,
    position,
    pressedAt: (x, y) => { pressRef.current = { x, y }; },
    ask: () => setAsks((n) => n + 1),
    // Asked for with the keyboard (M-12): beside the verse itself, with focus moving into it.
    askFrom: (el) => {
      const { left, top, width, height } = el.getBoundingClientRect();
      pressRef.current = { x: left + width / 2, y: top + height / 2 };
      takesFocusRef.current = true;
    },
    hasFocus: () => !!actionsRef.current?.contains(document.activeElement),
  };
}
