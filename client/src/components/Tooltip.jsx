import { useState, useRef, useEffect, useLayoutEffect, useCallback, cloneElement, isValidElement } from 'react';
import { createPortal } from 'react-dom';

/**
 * Accessible, styled tooltip. Shows a short label on hover AND keyboard focus,
 * so it works for mouse and keyboard users alike. The bubble is rendered in a
 * portal with fixed positioning, so it is never clipped by a parent's overflow
 * and it auto-flips when it would run off the top/bottom of the screen.
 *
 * It opens on MOUSE hover and on KEYBOARD focus only. A tap on a touch screen
 * fires compatibility mouse events and focuses the button, which used to leave
 * the bubble stuck over the screen after the tap; pointer type and
 * :focus-visible tell those apart. To explain something on touch, use
 * <InfoHint>, which opens on tap.
 *
 * Hover and focus content has to be possible to put away and to point at (WCAG
 * 1.4.13): Escape hides it, and the pointer can move onto the bubble. A mouse only
 * passing over a row of buttons sets none of them off (OPEN_DELAY), and one is up at
 * a time.
 *
 * Touch screens have no hover, so the trigger ALWAYS receives an aria-label too
 * (taken from `label` unless the child already sets one) — never rely on the
 * tooltip alone to name an icon button. The bubble only repeats that name for the
 * eye, so it is hidden from screen readers.
 *
 * RTL: positioning is symmetric (centred on the trigger) and the bubble text
 * inherits the document `dir`, so it reads correctly in Arabic.
 *
 * Usage:
 *   <Tooltip label={t('tooltips.play')}>
 *     <button>…</button>
 *   </Tooltip>
 */
// Keyboard focus, not the focus a tap or a click leaves behind.
const isFocusVisible = (el) => {
  try { return el.matches(':focus-visible'); } catch { return true; }
};

const GAP = 8;      // distance between trigger and bubble
const MARGIN = 8;   // keep this far from the viewport edge
const OPEN_DELAY = 400;   // ms a mouse rests on the trigger first
const STAY_WARM = 400;    // ms after one closes during which the next opens at once
const CLOSE_DELAY = 120;  // ms to cross the gap onto the bubble

const shared = { hide: null, closedAt: -STAY_WARM }; // the one that is up, and when the last one went

export default function Tooltip({ label, children, placement = 'top', className = '', suppressed = false }) {
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState(null);          // { top, left, place, arrow }
  const triggerRef = useRef(null);
  const bubbleRef = useRef(null);
  const timer = useRef(null);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setOpen(false); setVisible(false); setPos(null);
  }, []);
  const show = useCallback(() => {
    clearTimeout(timer.current);
    if (shared.hide !== hide) shared.hide?.();
    shared.hide = hide;
    setOpen(true);
  }, [hide]);
  useEffect(() => () => clearTimeout(timer.current), []);

  // The bubble counts as inside the trigger here (React follows the portal), so
  // reaching it cancels the closing.
  const enter = (e) => {
    if (e.pointerType === 'touch') return;
    clearTimeout(timer.current);
    if (open) return;
    const isWarm = shared.hide !== null || performance.now() - shared.closedAt < STAY_WARM;
    timer.current = setTimeout(show, isWarm ? 0 : OPEN_DELAY);
  };
  const leave = (e) => {
    if (e.pointerType === 'touch') return;
    clearTimeout(timer.current);
    timer.current = setTimeout(hide, CLOSE_DELAY);
  };

  useEffect(() => {
    if (!open) return undefined;
    // Not stopped: the same press may still close the dialog the trigger is in.
    const onKey = (e) => { if (e.key === 'Escape') hide(); };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      shared.closedAt = performance.now();
      if (shared.hide === hide) shared.hide = null;
    };
  }, [open, hide]);

  // Measure the trigger + bubble once mounted, then place (and possibly flip).
  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !bubbleRef.current) return;
    const t = triggerRef.current.getBoundingClientRect();
    const b = bubbleRef.current.getBoundingClientRect();

    let place = placement;
    if (place === 'top' && t.top < b.height + GAP + MARGIN) place = 'bottom';
    else if (place === 'bottom' && t.bottom + b.height + GAP + MARGIN > window.innerHeight) place = 'top';

    const centerX = t.left + t.width / 2;
    let left = centerX - b.width / 2;
    left = Math.max(MARGIN, Math.min(left, window.innerWidth - b.width - MARGIN));
    const top = place === 'top' ? t.top - b.height - GAP : t.bottom + GAP;

    setPos({ top, left, place, arrow: centerX - left });
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, [open, placement, label]);

  if (!isValidElement(children)) return children;

  // Always name the interactive element for screen readers / touch users.
  const trigger = cloneElement(children, {
    'aria-label': children.props['aria-label'] ?? (typeof label === 'string' ? label : undefined),
  });

  const onTop = pos?.place === 'top';

  return (
    <span
      ref={triggerRef}
      className={`inline-flex ${className}`}
      onPointerEnter={enter}
      onPointerLeave={leave}
      onPointerDown={hide}
      onFocus={(e) => { if (isFocusVisible(e.target)) show(); }}
      onBlur={hide}
    >
      {trigger}
      {open && !suppressed && label && createPortal(
        <span
          ref={bubbleRef}
          data-tooltip
          aria-hidden="true"
          onClick={(e) => e.stopPropagation()}
          style={{ position: 'fixed', top: pos?.top ?? -9999, left: pos?.left ?? -9999, zIndex: 9999 }}
          className={`max-w-[220px] rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium leading-snug text-canvas shadow-lg transition-opacity duration-150 ${
            visible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {label}
          <span
            className="absolute w-2 h-2 rotate-45 bg-ink"
            style={{
              left: pos ? Math.max(8, Math.min(pos.arrow, 212)) - 4 : '50%',
              [onTop ? 'bottom' : 'top']: -4,
            }}
          />
        </span>,
        document.body
      )}
    </span>
  );
}
