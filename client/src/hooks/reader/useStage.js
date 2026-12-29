import { useLayoutEffect, useRef } from 'react';
import { useMushafZoom } from '../useMushafZoom';

// The page's place in the window: the page itself (`viewportRef`), the box a zoomed page is panned
// in (`scrollerRef`; at the default fit it does not scroll), and the two bars that float over them.
export function useStage({ visiblePages, isBlocked }) {
  const viewportRef = useRef(null);
  const scrollerRef = useRef(null);
  const barRef = useRef(null);     // the reader's bar, at the bottom
  const findBarRef = useRef(null); // the search's bar, at the top
  const zoom = useMushafZoom({ scrollerRef, viewportRef, isBlocked });

  // A turn keeps the level, and opens the new page where a page is read from: its top right.
  const { toReadingStart } = zoom;
  useLayoutEffect(() => { toReadingStart(); }, [visiblePages, toReadingStart]);

  return {
    viewportRef, scrollerRef, barRef, findBarRef, zoom, isZoomed: zoom.isZoomed,
    // Pan a zoomed page sideways by part of the window. False when it is not zoomed, or is against
    // that edge already.
    pan: (dir) => {
      const box = scrollerRef.current;
      if (!box || box.scrollWidth <= box.clientWidth + 1) return false;
      const before = box.scrollLeft;
      box.scrollBy({ left: dir * box.clientWidth * 0.4, behavior: 'instant' });
      return Math.abs(box.scrollLeft - before) > 1;
    },
  };
}
