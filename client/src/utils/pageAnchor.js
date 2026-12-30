// A point on the page that can be found again once the page has another size.
//
// It is kept as a FRACTION OF A PAGE'S CANVAS, the one box that scales exactly: a card's padding, the
// running head and the gap in a spread don't. Points are { x, y } in the window's px.

const distanceTo = ({ left, right }, x) => Math.max(left - x, x - right, 0);

const canvasNearest = (root, x) => {
  const canvases = [...root.querySelectorAll('.mushaf-canvas')].map((canvas) => ({ canvas, box: canvas.getBoundingClientRect() }));
  return canvases.reduce((a, b) => (a && distanceTo(a.box, x) <= distanceTo(b.box, x) ? a : b), null);
};

// The point of the page under `point`, or null while there is no page.
export const anchorAt = (root, { x, y }) => {
  const nearest = canvasNearest(root, x);
  if (!nearest?.box.width || !nearest.box.height) return null;
  const { canvas, box } = nearest;
  return { canvas, across: (x - box.left) / box.width, down: (y - box.top) / box.height };
};

// How far the anchored point is from `point` now.
export const driftOf = ({ canvas, across, down }, { x, y }) => {
  if (!canvas.isConnected) return { x: 0, y: 0 }; // its page was turned away
  const box = canvas.getBoundingClientRect();
  return { x: box.left + across * box.width - x, y: box.top + down * box.height - y };
};

// What a scroll box shows of its content: its inside, without the scrollbars. (clientLeft takes in one that a
// right-to-left box draws on its LEFT.)
export const paneOf = (box) => {
  const outer = box.getBoundingClientRect();
  const left = outer.left + box.clientLeft;
  const top = outer.top + box.clientTop;
  return { left, top, right: left + box.clientWidth, bottom: top + box.clientHeight };
};

// The middle of what is in view of it.
export const middleOf = (box) => {
  const { left, right, top, bottom } = paneOf(box);
  const seen = { top: Math.max(top, 0), bottom: Math.min(bottom, window.innerHeight) };
  const { top: from, bottom: to } = seen.bottom > seen.top ? seen : { top, bottom };
  return { x: (left + right) / 2, y: (from + to) / 2 };
};
