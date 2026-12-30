// The levels the page can be zoomed to. 1 fits it to the window; smaller than that has no purpose.
//
// 300% is the most: on a 1366×768 laptop a fitted page's glyphs are some 18 px tall, and at 3× a single
// printed line is already 1000 px wide, so that reading means panning along every line. It also keeps the
// largest spread to a size that the graphics card handles with ease.
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;
const STEPS = [1, 1.25, 1.5, 1.75, 2, 2.5, 3];
const ROUNDING = 0.001;
// The last sliver goes to the fit, so that a pinch that ends at 101% doesn't leave the page in a scroll box
// a few pixels bigger than its window.
const NEARLY_FITTED = 1.02;

export const clampZoom = (level) => {
  if (level < NEARLY_FITTED) return ZOOM_MIN;
  return Math.round(Math.min(ZOOM_MAX, level) * 1000) / 1000;
};

// The next step up (direction 1) or down (-1).
export const stepFrom = (level, direction) => (direction > 0
  ? STEPS.find((step) => step > level + ROUNDING) ?? ZOOM_MAX
  : STEPS.findLast((step) => step < level - ROUNDING) ?? ZOOM_MIN);
