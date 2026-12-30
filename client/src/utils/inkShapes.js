// The geometry of drawing on a page (pure functions). Points are [x, y] in the page's own fixed space,
// 524 × 800, extended into the margins around it so the gutter can be written in too. The server checks
// strokes against the same bounds (server/utils/annotationRules.js).
const PAGE = { width: 524, height: 800 };
const MARGIN = { x: 52, y: 34 };

export const INK_BOX = {
  left: -MARGIN.x,
  top: -MARGIN.y,
  width: PAGE.width + 2 * MARGIN.x,
  height: PAGE.height + 2 * MARGIN.y,
};

const SNAP_WITHIN = (5 * Math.PI) / 180;
const EIGHTH_TURN = Math.PI / 4;

// To a tenth, as the server stores them: the same stroke then compares equal (utils/ink.js).
const round1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
const square = (v) => v * v;

// The point of the page under a point of the window, given the box the page is drawn in.
export const pointIn = (rect, clientX, clientY) => {
  const { left, top, width, height } = INK_BOX;
  return [
    round1(clamp(left + ((clientX - rect.left) / rect.width) * width, left, left + width)),
    round1(clamp(top + ((clientY - rect.top) / rect.height) * height, top, top + height)),
  ];
};

// An SVG path. A single point is a line to itself, which its round cap draws as a dot.
export const pathOf = (points) => {
  const drawn = points.length === 1 ? [points[0], points[0]] : points;
  return drawn.length ? `M ${drawn.map(([x, y]) => `${x} ${y}`).join(' L ')}` : '';
};

const squaredDistance = ([px, py], [ax, ay], [bx, by]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const length = square(dx) + square(dy);
  const along = length ? clamp(((px - ax) * dx + (py - ay) * dy) / length, 0, 1) : 0;
  return square(px - ax - along * dx) + square(py - ay - along * dy);
};

// Whether the eraser at `point` touches a stroke: within half its width and a little, never less than 8.
export const isTouched = ({ points, width }, point) => {
  const reach = square(Math.max(width / 2 + 6, 8));
  return points.some((p, i) => squaredDistance(point, points[Math.max(0, i - 1)], p) <= reach);
};

// The end of a straight line from `anchor` towards `point`: at 0, 45 or 90 degrees when it is within
// 5 of one.
export const snapped = (anchor, point) => {
  const [dx, dy] = [point[0] - anchor[0], point[1] - anchor[1]];
  const angle = Math.atan2(dy, dx);
  const nearest = Math.round(angle / EIGHTH_TURN) * EIGHTH_TURN;
  if (Math.abs(angle - nearest) > SNAP_WITHIN) return point;
  const length = Math.hypot(dx, dy);
  return [round1(anchor[0] + Math.cos(nearest) * length), round1(anchor[1] + Math.sin(nearest) * length)];
};
