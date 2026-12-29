import { useRef } from 'react';

const MIN_PX = 60;
const MOSTLY_SIDEWAYS = 1.5; // how much longer than high, so that scrolling is never taken for one
const PANNED_PX = 2;

// Swipe right for the next page, left for the one before, as in the printed mushaf.
//   isBlocked()   a tour or the ink has the touch
//   isDrag()      the gesture turned out to be a drag over verses
export function useSwipe({ scrollerRef, isBlocked, isDrag, onNext, onPrev }) {
  const startRef = useRef(null);
  const placeOf = (touch) => {
    const box = scrollerRef.current;
    return { x: touch.clientX, y: touch.clientY, left: box?.scrollLeft ?? 0, top: box?.scrollTop ?? 0 };
  };
  return {
    onTouchStart: (e) => { startRef.current = isBlocked() ? null : placeOf(e.touches[0]); },
    onTouchEnd: (e) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start || isBlocked() || isDrag()) return;
      const end = placeOf(e.changedTouches[0]);
      // On a zoomed page one finger pans. A swipe has to find the page against its edge already.
      if (Math.abs(end.left - start.left) > PANNED_PX || Math.abs(end.top - start.top) > PANNED_PX) return;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      if (Math.abs(dx) < MIN_PX || Math.abs(dx) < Math.abs(dy) * MOSTLY_SIDEWAYS) return;
      if (dx > 0) onNext();
      else onPrev();
    },
  };
}
