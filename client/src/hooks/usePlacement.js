import { useLayoutEffect, useState } from 'react';
import { placeBeside } from '../utils/placement';

// Places a floating box beside its element (utils/placement.js) before it is painted, and again when `content`
// changes its size. Null until it has been measured.
export function usePlacement(anchorRef, boxRef, { side, gap, content }) {
  const [place, setPlace] = useState(null);
  useLayoutEffect(() => {
    const anchor = anchorRef.current.getBoundingClientRect();
    const box = boxRef.current.getBoundingClientRect();
    setPlace(placeBeside(anchor, box, { side, gap }));
  }, [anchorRef, boxRef, side, gap, content]);
  return place;
}
