import { listen } from '../../utils/listen';
import { anchorAt } from '../../utils/pageAnchor';
import { stepFrom } from '../../utils/zoomLevel';

// One gesture goes on zooming even if the page shrinks out from under the pointer meanwhile, rather than
// handing the rest of it to the browser.
const SAME_GESTURE_MS = 400;
const SAME_SPOT = 2; // px
const NOTCH = 50;    // px: a turn of a mouse's wheel; a pinch streams smaller ones

// Ctrl+wheel over the page, and a trackpad's pinch, which browsers deliver as exactly that. Anywhere else
// both are left to the browser, whose own zoom people rely on; Ctrl +/−/0 are never touched. Nor is a pinch
// with two fingers: a phone does that by itself.
//
//   zoom   the PageZoom. It is laid out once a frame, however many events come in.
export const watchWheelZoom = (zoom) => {
  const { scroller, viewport } = zoom;
  let frame = 0;
  let level = null; // asked for since the last frame
  let pointer = null;
  let held = null;  // { point, anchor }: what this gesture zooms about
  let goesOnUntil = 0;

  const apply = () => {
    frame = 0;
    // The pointer is still, so it is the SAME point of the page as at the last step. Taking it afresh would
    // pick up each step's rounding, and let it add up.
    const isStill = held && Math.abs(held.point.x - pointer.x) <= SAME_SPOT && Math.abs(held.point.y - pointer.y) <= SAME_SPOT;
    if (!isStill) held = { point: pointer, anchor: anchorAt(viewport, pointer) };
    zoom.zoomTo(level, held.point, held.anchor);
    level = null;
  };

  const onWheel = (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    const now = performance.now();
    if (now > goesOnUntil) {
      if (!viewport.contains(e.target)) return;
      held = null;
    }
    goesOnUntil = now + SAME_GESTURE_MS;
    e.preventDefault();
    const from = level ?? zoom.level;
    // A notch is one step; a pinch goes smoothly, the way the browser's own does.
    const isNotch = e.deltaMode !== 0 || Math.abs(e.deltaY) >= NOTCH;
    level = isNotch ? stepFrom(from, e.deltaY < 0 ? 1 : -1) : from * Math.exp(-e.deltaY / 100);
    pointer = { x: e.clientX, y: e.clientY };
    frame ||= requestAnimationFrame(apply);
  };

  const stopListening = listen(scroller, { wheel: onWheel }, { passive: false });
  return () => {
    stopListening();
    cancelAnimationFrame(frame);
  };
};
