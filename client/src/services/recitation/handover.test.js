import { describe, expect, it } from 'vitest';
import { createClock, planStart } from './handover';

const plan = (fields) => planStart({ end: 10000, rate: 1, tail: 0, head: 0, zeros: 0, tight: false, delay: 68, ...fields });

describe('when the next verse is started', () => {
  it('on time when nothing is known about the files', () => {
    expect(plan({})).toEqual({ skip: 0, at: 10000, stopAt: null });
  });
  it('ahead by the delay of this device, less the margin', () => {
    expect(plan({ tail: 500 }).at).toBe(10000 - 60);
  });
  it('never further ahead than the silence it would land on', () => {
    expect(plan({ tail: 50 }).at).toBe(10000 - 20); // 30 ms of it are left alone
    expect(plan({ tail: 0, zeros: 40, delay: 500 }).at).toBe(10000 - 40);
  });
  it('file times shrink with the speed', () => {
    expect(plan({ tail: 50, rate: 2 }).at).toBe(10000 - 10);
  });
});

describe('the short pause', () => {
  it('leaves a pause that is short already', () => {
    expect(plan({ tight: true, tail: 80, head: 60 })).toMatchObject({ skip: 0, stopAt: null });
  });
  it('trims the next opening first, then this ending, and never within 30 ms of a sound', () => {
    expect(plan({ tight: true, tail: 400, head: 300 })).toMatchObject({ skip: 270, stopAt: 10000 - 280 });
    const all = plan({ tight: true, tail: 2000, head: 100, delay: 0 });
    expect(all.skip).toBe(70);
    expect(all.stopAt).toBe(10000 - (2100 - 150 - 70));
  });
});

describe('the clock', () => {
  const reads = (clock, list) => list.forEach(([now, currentTime]) => clock.read({ currentTime, playbackRate: 1 }, now));

  it('projects the end once it has a few fresh readings', () => {
    const clock = createClock();
    reads(clock, [[0, 1], [16, 1], [32, 1.032]]);
    expect(clock.reaches(3)).toBeNull();
    reads(clock, [[48, 1.048], [64, 1.064]]);
    expect(clock.reaches(3)).toBeCloseTo(2000);
  });
  it('forgets everything when the verse goes back to its beginning', () => {
    const clock = createClock();
    reads(clock, [[0, 1], [16, 1.016], [32, 1.032], [48, 1.048], [64, 0]]);
    expect(clock.reaches(3)).toBeNull();
  });
});
