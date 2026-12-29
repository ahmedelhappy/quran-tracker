// What the edges of the page do to a drag that is held there: they turn the page, and scroll a
// zoomed one.

const TURN_AFTER_MS = 550;       // so that a quick drag across the page can't flip it in passing
const TURN_AGAIN_AFTER_MS = 900; // slower once it runs: a page holds many verses to overshoot by
const SCROLL_ZONE = 40;          // px from the visible edge in which it scrolls
const SCROLL_STEP = 18;          // px a frame at the very edge

// Turns the page while the pointer is held at a side, one page per wait. By a timer rather than on
// the next move: a pointer held perfectly still makes no more moves, and would wait there for a
// turn that never comes.
export const createEdgeTurner = (turn) => {
  let side = null;
  let timer = null;
  const at = (next) => {
    if (next === side) return; // already waiting out this side
    clearTimeout(timer);
    side = next;
    if (!side) return;
    const run = () => { turn(side); timer = setTimeout(run, TURN_AGAIN_AFTER_MS); };
    timer = setTimeout(run, TURN_AFTER_MS);
  };
  return { at, stop: () => at(null) };
};

// Along one axis, px a frame: the closer to the edge the faster, 0 away from both.
const pace = (distance) => Math.min(1, Math.max(0, (SCROLL_ZONE - distance) / SCROLL_ZONE)) * SCROLL_STEP;
export const scrollStep = (at, start, end) => {
  if (at < start + SCROLL_ZONE) return -pace(at - start);
  if (at > end - SCROLL_ZONE) return pace(end - at);
  return 0;
};

// Scrolls a zoomed page while the pointer is held near an edge of the part in view, as selecting
// text does. `onScrolled` runs after each step: what is under the still pointer has changed.
//   boxInView()   the scrolling element, or null while there is nothing to scroll
export const createEdgeScroller = (boxInView, onScrolled) => {
  let frame = 0;
  const stop = () => { cancelAnimationFrame(frame); frame = 0; };
  const at = (x, y) => {
    stop();
    const box = boxInView();
    if (!box) return;
    const step = () => {
      const { left, right, top, bottom } = box.getBoundingClientRect();
      const dx = scrollStep(x, left, right);
      const dy = scrollStep(y, Math.max(top, 0), Math.min(bottom, window.innerHeight));
      if (!dx && !dy) return;
      const before = [box.scrollLeft, box.scrollTop];
      box.scrollBy({ left: dx, top: dy, behavior: 'instant' });
      if (box.scrollLeft === before[0] && box.scrollTop === before[1]) return; // against the edge
      onScrolled(x, y);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };
  return { at, stop };
};
