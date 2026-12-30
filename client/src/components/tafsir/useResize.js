import { useState } from 'react';
import { clampWidth, NARROWEST, USUAL, WIDEST } from '../../utils/tafsirWidth';

const STEP = 16; // px, by keyboard
const BIG_STEP = 64;

// The handle on the panel's inner edge, dragged or moved with the arrows. The edge faces the page in both
// writing directions, so it is moved away from the panel to widen it: to the left in English, where the
// panel is on the right, and to the right in Arabic.
//
//   width      as it was left; `onCommit(px)` hears of the new one, when the handle is let go. While it is
//              dragged only the panel is drawn again, not the whole reader (M-10).
//   isOn       whether the panel is a column at all. A drag ends with that, or with the panel, and then
//              changes nothing.
export function useResize({ width, isOn, isArabic, onCommit }) {
  const [drag, setDrag] = useState(null); // { fromX, width }
  if (drag && !isOn) setDrag(null);
  const widthAt = (e) => clampWidth(width + (isArabic ? e.clientX - drag.fromX : drag.fromX - e.clientX));

  const [wider, narrower] = isArabic ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
  const widthFrom = (e) => {
    const step = e.shiftKey ? BIG_STEP : STEP;
    return { [wider]: width + step, [narrower]: width - step, Home: NARROWEST, End: WIDEST }[e.key];
  };

  return {
    width: drag?.width ?? width,
    isDragging: drag != null,
    handle: {
      onPointerDown: (e) => {
        if (e.button) return;
        e.preventDefault(); // it is not the start of a text selection, nor of a swipe across the page
        e.stopPropagation();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setDrag({ fromX: e.clientX, width });
      },
      onPointerMove: (e) => { if (drag) setDrag({ ...drag, width: widthAt(e) }); },
      onPointerUp: (e) => {
        if (!drag) return;
        setDrag(null);
        onCommit(widthAt(e));
      },
      onLostPointerCapture: () => setDrag(null),
      onDoubleClick: () => onCommit(clampWidth(USUAL)),
      // A key the handle uses is spent here: it used to turn the page as well (M-12).
      onKeyDown: (e) => {
        const next = widthFrom(e);
        if (next === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        onCommit(clampWidth(next));
      },
    },
  };
}
