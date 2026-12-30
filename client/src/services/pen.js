import { snapped } from '../utils/inkShapes';

const MIN_STEP = 2; // points closer than this to the last one are left out

// One stroke while it is being drawn. With Shift held it is a straight line from the point where Shift
// went down to the pointer, in place of anything drawn since; let go in mid-stroke, that line stays and
// the stroke goes on by hand.
export class Pen {
  constructor(point) {
    this.points = [point];
    this.last = point;
    this.isStraight = false;
  }

  // The straight line as it would be now.
  withLineTo(point) {
    return [...this.points, snapped(this.points.at(-1), point)];
  }

  // Moves the pen; answers the stroke to draw, or null when nothing changed.
  moveTo(point, { isStraight }) {
    if (isStraight) {
      this.isStraight = true;
      return this.withLineTo(point);
    }
    if (this.isStraight) {
      this.isStraight = false;
      this.points = this.withLineTo(point);
      this.last = this.points.at(-1);
    }
    if (Math.hypot(point[0] - this.last[0], point[1] - this.last[1]) < MIN_STEP) return null;
    this.last = point;
    this.points = [...this.points, point];
    return this.points;
  }

  // The finished stroke, let go at `point`.
  end(point) {
    return this.isStraight ? this.withLineTo(point) : this.points;
  }
}
