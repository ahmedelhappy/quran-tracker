import { describe, expect, it } from 'vitest';
import { INK_BOX, isTouched, pathOf, pointIn, snapped } from './inkShapes';

// The page drawn at twice its size, 100 px from the window's corner.
const rect = { left: 100, top: 100, width: INK_BOX.width * 2, height: INK_BOX.height * 2 };

describe('drawing on a page', () => {
  it('turns a point of the window into one of the page, kept inside its margins', () => {
    expect(pointIn(rect, 100, 100)).toEqual([-52, -34]);
    expect(pointIn(rect, 100 + 2 * 52, 100 + 2 * 34)).toEqual([0, 0]);
    expect(pointIn(rect, 9999, -9999)).toEqual([576, -34]);
  });

  it('draws a single point as a dot', () => {
    expect(pathOf([[1, 2], [3, 4]])).toBe('M 1 2 L 3 4');
    expect(pathOf([[1, 2]])).toBe('M 1 2 L 1 2');
    expect(pathOf([])).toBe('');
  });

  it('erases a stroke it touches anywhere along its length, and no other', () => {
    const line = { width: 3, points: [[0, 0], [100, 0]] };
    expect(isTouched(line, [50, 7.9])).toBe(true);
    expect(isTouched(line, [50, 8.1])).toBe(false);
    expect(isTouched(line, [109, 0])).toBe(false); // past its end
    expect(isTouched({ ...line, width: 20 }, [50, 15.9])).toBe(true); // a thick one reaches further
    expect(isTouched({ width: 3, points: [[5, 5]] }, [5, 12])).toBe(true);
  });

  it('keeps a straight line level, upright or diagonal when it nearly is', () => {
    expect(snapped([0, 0], [100, 5])).toEqual([100.1, 0]);
    expect(snapped([0, 0], [4, -100])).toEqual([0, -100.1]);
    expect(snapped([0, 0], [50, 52])[0]).toBeCloseTo(snapped([0, 0], [50, 52])[1]);
    expect(snapped([0, 0], [100, 20])).toEqual([100, 20]);
    expect(snapped([3, 3], [3, 3])).toEqual([3, 3]);
  });
});
