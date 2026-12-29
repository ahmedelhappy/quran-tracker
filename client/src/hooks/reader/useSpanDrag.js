import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { createEdgeScroller, createEdgeTurner } from '../../services/dragEdges';
import { ordOfElement } from '../../utils/mushafDom';
import { keyOfOrd, ordOfKey } from '../../utils/verseIndex';

const SLOP = 5;            // px before a press counts as a drag rather than a tap
const TOUCH_HOLD_MS = 400; // how long a finger rests before it starts picking
const EDGE_W = 64;         // px of the page's sides that count as its edge

const spanOf = ({ from, to }) => ({ startOrd: Math.min(from, to), endOrd: Math.max(from, to) });
const hasMoved = (drag, e) => Math.abs(e.clientX - drag.x) > SLOP || Math.abs(e.clientY - drag.y) > SLOP;

// Press a verse and drag over the ones after it to pick a run of verses.
//
// Both ends are global ayah numbers, as in a repeated passage. Held at the page's edge, the drag
// turns the page and goes on: the start never moves, so a turn extends the run.
//
// What it must not fight, and how: drawing, marking verses and the hide-all self-test own the
// drags on the page, so it is off (`enabled`); a finger has to press and HOLD first, which leaves
// taps, swipes and scrolling alone; and the click that ends a drag is swallowed, so it is not
// also a tap on the word it ended over.
//
//   onStart()                  the run now covers what was picked before
//   onPick(startOrd, endOrd)   let go
//   onHold(verseKey)           a finger that held a verse and never left it: touch's right-click
//   turn(dir)                  turn to the 'next' or 'prev' page; answers whether it did
export function useSpanDrag({ enabled, stage, verses, turn, onStart, onPick, onHold }) {
  const [span, setSpan] = useState(null); // the run being dragged out right now
  const dragRef = useRef(null);
  const draggedRef = useRef(false);       // from the end of a drag to the next press
  const { viewportRef, scrollerRef, isZoomed } = stage;

  const onPointerDown = (e) => {
    draggedRef.current = false;
    if (!enabled() || e.button > 0) return;
    const ord = ordOfElement(e.target);
    if (ord == null) return;
    const byTouch = e.pointerType !== 'mouse';
    const drag = {
      pointerId: e.pointerId, byTouch, x: e.clientX, y: e.clientY, from: ord, to: ord,
      ready: !byTouch, moving: false, turned: null, shown: null, holdTimer: null,
    };
    if (byTouch) {
      drag.holdTimer = setTimeout(() => {
        if (dragRef.current !== drag) return;
        drag.ready = true;
        drag.moving = true;
        setSpan(spanOf(drag)); // so that the hold can be seen
      }, TOUCH_HOLD_MS);
    }
    dragRef.current = drag;
  };

  const grow = useEffectEvent((next) => { onStart(); setSpan(next); });
  const turnPage = useEffectEvent((dir) => { if (turn(dir)) dragRef.current.turned = dir; });
  const letGo = useEffectEvent((drag) => {
    const { startOrd, endOrd } = spanOf(drag);
    if (startOrd !== endOrd) onPick(startOrd, endOrd);
    // Never left its verse. With a mouse that is a wobble, and a wobble does nothing.
    else if (drag.byTouch) onHold(keyOfOrd(startOrd));
  });

  useEffect(() => {
    const extendTo = (x, y) => {
      const drag = dragRef.current;
      // elementFromPoint, not pointerenter on the words: a finger's gesture fires no enter or
      // leave, and the edges need the point anyway.
      const ord = ordOfElement(document.elementFromPoint(x, y));
      if (ord != null) { drag.to = ord; drag.turned = null; }
      // Most moves stay on the verse already under the pointer: then nothing is set, and the
      // reader does not draw again (M-10).
      const next = spanOf(drag);
      if (drag.shown?.startOrd !== next.startOrd || drag.shown?.endOrd !== next.endOrd) {
        drag.shown = next;
        grow(next);
      }
      // The PAGE's edge, not the window's: a zoomed page's counts once it is scrolled into view.
      const page = viewportRef.current?.getBoundingClientRect();
      if (!page) return;
      if (x <= page.left + EDGE_W) turner.at('next'); // forward is to the left in a mushaf
      else if (x >= page.right - EDGE_W) turner.at('prev');
      else turner.at(null);
    };
    const turner = createEdgeTurner((dir) => turnPage(dir));
    const scroller = createEdgeScroller(() => (isZoomed() ? scrollerRef.current : null), extendTo);

    const end = () => {
      const drag = dragRef.current;
      clearTimeout(drag?.holdTimer);
      turner.stop();
      scroller.stop();
      dragRef.current = null;
      setSpan(null);
      return drag;
    };
    const isItsPointer = (e) => dragRef.current?.pointerId === e.pointerId;

    const onMove = (e) => {
      if (!isItsPointer(e)) return;
      const drag = dragRef.current;
      if (!drag.moving && !hasMoved(drag, e)) return;
      // Moved before the hold was over: a swipe or a scroll, which this leaves alone.
      if (!drag.ready) { end(); return; }
      drag.moving = true;
      extendTo(e.clientX, e.clientY);
      scroller.at(e.clientX, e.clientY);
    };
    const onUp = (e) => {
      if (!isItsPointer(e)) return;
      const drag = end();
      if (!drag.moving) return; // a tap after all: the word has it
      draggedRef.current = true;
      letGo(drag);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', end);
      turner.stop();
      scroller.stop();
    };
  }, [viewportRef, scrollerRef, isZoomed]);

  // A page turned under the drag: reach over to its first verse (or its last, going back), so that
  // the run grows even if the pointer never moves again.
  useEffect(() => {
    const drag = dragRef.current;
    const ords = verses.map((v) => ordOfKey(v.verseKey));
    if (!drag?.turned || !ords.length) return;
    drag.to = drag.turned === 'next' ? Math.min(...ords) : Math.max(...ords);
    drag.turned = null;
    setSpan(spanOf(drag));
  }, [verses]);

  // The page must not scroll under a finger that is picking. The hold is over before any scroll
  // begins, so cancelling here still works.
  useEffect(() => {
    const page = viewportRef.current;
    const onTouchMove = (e) => {
      if (dragRef.current?.byTouch && dragRef.current.moving && e.cancelable) e.preventDefault();
    };
    page.addEventListener('touchmove', onTouchMove, { passive: false });
    return () => page.removeEventListener('touchmove', onTouchMove);
  }, [viewportRef]);

  return {
    span,
    onPointerDown,
    // For the capture phase, so that the word's own click never runs.
    onClickCapture: (e) => {
      if (!draggedRef.current) return;
      draggedRef.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
    // Whether the gesture under way, or the one just over, was a drag. pointerup and touchend come
    // in either order across browsers.
    isDrag: () => !!dragRef.current?.moving || draggedRef.current,
  };
}
