import { describe, expect, it } from 'vitest';
import { Pen } from './pen';

const byHand = { isStraight: false };
const straight = { isStraight: true };

describe('Pen', () => {
  it('collects the points of a stroke, leaving out the ones too close to matter', () => {
    const pen = new Pen([0, 0]);
    expect(pen.moveTo([1, 1], byHand)).toBeNull();
    expect(pen.moveTo([3, 0], byHand)).toEqual([[0, 0], [3, 0]]);
    expect(pen.moveTo([4, 0], byHand)).toBeNull();
    expect(pen.end([4, 0])).toEqual([[0, 0], [3, 0]]);
  });

  it('leaves a dot for a press that does not move', () => {
    expect(new Pen([5, 5]).end([5, 5])).toEqual([[5, 5]]);
  });

  it('draws a straight line from where Shift went down, whatever the way there', () => {
    const pen = new Pen([0, 0]);
    pen.moveTo([10, 0], byHand);
    expect(pen.moveTo([40, 30], straight)).toHaveLength(3);
    expect(pen.moveTo([60, 1], straight)).toEqual([[0, 0], [10, 0], [60, 0]]); // nearly level: level
    expect(pen.end([60, 1])).toEqual([[0, 0], [10, 0], [60, 0]]);
  });

  it('keeps the line and goes on by hand once Shift is let go', () => {
    const pen = new Pen([0, 0]);
    pen.moveTo([50, 1], straight);
    expect(pen.moveTo([50, 0], byHand)).toBeNull();
    expect(pen.points).toEqual([[0, 0], [50, 0]]);
    expect(pen.moveTo([55, 9], byHand)).toEqual([[0, 0], [50, 0], [55, 9]]);
    expect(pen.end([55, 9])).toHaveLength(3);
  });
});
