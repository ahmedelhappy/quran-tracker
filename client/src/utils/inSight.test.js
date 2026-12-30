import { describe, expect, it } from 'vitest';
import { boxAround, bringInto, centreInto, nudgeInto } from './inSight';

const room = { start: 100, end: 500 };

describe('nudgeInto', () => {
  it('leaves alone what is in sight', () => { expect(nudgeInto({ start: 100, end: 500 }, room)).toBe(0); });
  it('scrolls just enough, either way', () => {
    expect(nudgeInto({ start: 450, end: 550 }, room)).toBe(50);
    expect(nudgeInto({ start: 70, end: 170 }, room)).toBe(-30);
  });
  it('shows the beginning of what is longer than the room', () => {
    expect(nudgeInto({ start: 300, end: 900 }, room)).toBe(200);
  });
});

describe('bringInto', () => {
  const fromTheTop = (lead) => ({ lead, side: 'start' });
  it('brings in all of what fits, and moves nothing that is in', () => {
    expect(bringInto({ start: 70, end: 170 }, room, fromTheTop(70))).toBe(-30);
    expect(bringInto({ start: 450, end: 550 }, room, fromTheTop(450))).toBe(50);
    expect(bringInto({ start: 110, end: 490 }, room, fromTheTop(110))).toBe(0);
  });
  it('shows where something longer than the room begins, unless that is in already', () => {
    expect(bringInto({ start: 600, end: 1200 }, room, fromTheTop(600))).toBe(500);
    expect(bringInto({ start: 300, end: 900 }, room, fromTheTop(300))).toBe(0);
    // Read from its right-hand end.
    expect(bringInto({ start: 0, end: 700 }, room, { lead: 700, side: 'end' })).toBe(200);
  });
});

describe('centreInto', () => {
  it('goes to the middle, or nowhere when it is in sight already', () => {
    expect(centreInto({ start: 600, end: 640 }, room)).toBe(320);
    expect(centreInto({ start: 110, end: 150 }, room)).toBe(0);
  });
});

it('boxAround spans every element', () => {
  const el = (top, bottom, left, right) => ({ getBoundingClientRect: () => ({ top, bottom, left, right }) });
  expect(boxAround([el(10, 20, 5, 9), el(12, 40, 1, 7)])).toEqual({ top: 10, bottom: 40, left: 1, right: 9 });
});
