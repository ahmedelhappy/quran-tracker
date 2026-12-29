import { describe, it, expect } from 'vitest';
import { moved, pull, shiftOf } from './rowDrag';

// Five rows, 40 px apart.
const mids = [20, 60, 100, 140, 180];
const drag = (from) => ({ from, mids, slot: 40 });

describe('pull', () => {
  it('passes a row once its middle is past that row\'s', () => {
    expect(pull(drag(1), 39).to).toBe(1);
    expect(pull(drag(1), 41).to).toBe(2);
    expect(pull(drag(1), 95)).toEqual({ dy: 95, to: 3 });
    expect(pull(drag(3), -39).to).toBe(3);
    expect(pull(drag(3), -41).to).toBe(2);
  });

  it('stays in place level with a neighbour', () => {
    expect(pull(drag(2), 40).to).toBe(2);
    expect(pull(drag(2), -40).to).toBe(2);
  });

  it('keeps the row within half a slot of the ends', () => {
    expect(pull(drag(1), 900)).toEqual({ dy: 140, to: 4 });
    expect(pull(drag(1), -900)).toEqual({ dy: -60, to: 0 });
  });
});

describe('shiftOf', () => {
  it('slides the rows that were passed, and only those', () => {
    const down = { from: 1, to: 3, dy: 95, slot: 40 };
    expect(mids.map((_, i) => shiftOf(i, down))).toEqual([0, 95, -40, -40, 0]);
    const up = { from: 3, to: 1, dy: -95, slot: 40 };
    expect(mids.map((_, i) => shiftOf(i, up))).toEqual([0, 40, 40, -95, 0]);
  });
});

describe('moved', () => {
  it('takes one item to another place', () => {
    expect(moved(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moved(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moved(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});
