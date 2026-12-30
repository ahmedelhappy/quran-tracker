import { useLayoutEffect, useRef, useState } from 'react';
import { PageZoom } from '../../services/zoom/pageZoom';
import { useLatest } from '../useLatest';

const PAN_BY = 0.4; // of the window

// The page's place in the window: the page itself (`viewportRef`), the box a zoomed page is panned
// in (`scrollerRef`; at the default fit it does not scroll), and the two bars that float over them.
export function useStage({ visiblePages, isBlocked }) {
  const viewportRef = useRef(null);
  const scrollerRef = useRef(null);
  const barRef = useRef(null);     // the reader's bar, at the bottom
  const findBarRef = useRef(null); // the search's bar, at the top
  const [zoom] = useState(() => new PageZoom());

  // Before the first paint, so that the page is drawn at its saved level at once.
  const latest = useLatest(isBlocked);
  useLayoutEffect(
    () => zoom.attach(scrollerRef.current, viewportRef.current, { isBlocked: () => latest.current() }),
    [zoom, latest],
  );
  // A turn keeps the level, and opens the new page where a page is read from: its top right.
  useLayoutEffect(() => { zoom.toReadingStart(); }, [visiblePages, zoom]);

  return {
    viewportRef, scrollerRef, barRef, findBarRef, zoom, isZoomed: zoom.isZoomed,
    // Pan a zoomed page sideways by part of the window. False when it is not zoomed, or is against
    // that edge already.
    pan: (dir) => {
      const box = scrollerRef.current;
      if (!box || box.scrollWidth <= box.clientWidth + 1) return false;
      const before = box.scrollLeft;
      box.scrollBy({ left: dir * box.clientWidth * PAN_BY, behavior: 'instant' });
      return Math.abs(box.scrollLeft - before) > 1;
    },
  };
}
