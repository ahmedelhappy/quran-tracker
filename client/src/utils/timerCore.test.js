import { describe, it, expect } from 'vitest';
import {
  boundaryTime, buildPlan, elapsedOf, formatDuration, isLive, liveReadout, nextBoundaryAt, phaseAt, readoutOf, stopwatchStatus, timerStatus,
} from './timerCore';

const MIN = 60000;
const NOW = 1_000_000_000;
const intervals = { enabled: true, breakMin: 5, rounds: 3 };
const running = (plan, elapsed) => ({ plan, startedAt: NOW - elapsed, accumulated: 0 });
const state = (over = {}) => ({
  mode: 'timer', stopwatch: { startedAt: null, accumulated: 0 }, timer: { duration: 10 * MIN, run: null }, ...over,
});
const settings = { clock24: true, clockSeconds: false };

describe('elapsedOf', () => {
  it('adds the time banked before a pause to the stretch going on now', () => {
    expect(elapsedOf({ startedAt: NOW - 2000, accumulated: 5000 }, NOW)).toBe(7000);
    expect(elapsedOf({ startedAt: null, accumulated: 5000 }, NOW)).toBe(5000);
    expect(elapsedOf(null, NOW)).toBe(0);
  });

  it('never runs backwards when the clock is set back', () => {
    expect(elapsedOf({ startedAt: NOW + 9000, accumulated: 5000 }, NOW)).toBe(5000);
  });
});

describe('buildPlan', () => {
  it('is one focus period without intervals', () => {
    expect(buildPlan(25 * MIN, { ...intervals, enabled: false })).toEqual([{ kind: 'focus', ms: 25 * MIN, round: 1, rounds: 1 }]);
  });

  it('alternates focus and break, with no break after the last focus', () => {
    expect(buildPlan(25 * MIN, intervals).map((p) => `${p.kind} ${p.round}`))
      .toEqual(['focus 1', 'break 1', 'focus 2', 'break 2', 'focus 3']);
  });
});

describe('phaseAt', () => {
  const plan = buildPlan(25 * MIN, intervals);

  it('says which period it is, what is left of it, and how many are over', () => {
    expect(phaseAt(plan, 27 * MIN)).toMatchObject({ index: 1, remaining: 3 * MIN, passed: 1, done: false, phase: { kind: 'break' } });
    expect(phaseAt(plan, 25 * MIN)).toMatchObject({ index: 1, remaining: 5 * MIN }); // a boundary belongs to what follows
  });

  it('is done once every period has passed', () => {
    expect(phaseAt(plan, 85 * MIN)).toMatchObject({ remaining: 0, passed: 5, done: true });
  });
});

describe('the status', () => {
  const plan = buildPlan(10 * MIN);

  it('of a countdown: idle, running, paused, then done until it is dismissed', () => {
    expect(timerStatus(null, NOW)).toBe('idle');
    expect(timerStatus(running(plan, MIN), NOW)).toBe('running');
    expect(timerStatus({ plan, startedAt: null, accumulated: MIN }, NOW)).toBe('paused');
    expect(timerStatus(running(plan, 11 * MIN), NOW)).toBe('done');
  });

  it('of the stopwatch', () => {
    expect(stopwatchStatus({ startedAt: null, accumulated: 0 })).toBe('idle');
    expect(stopwatchStatus({ startedAt: NOW, accumulated: 0 })).toBe('running');
    expect(stopwatchStatus({ startedAt: null, accumulated: 1 })).toBe('paused');
  });

  it('is live only while a time moves', () => {
    expect(isLive(state())).toBe(false);
    expect(isLive(state({ mode: 'clock' }))).toBe(true);
    expect(isLive(state({ stopwatch: { startedAt: NOW, accumulated: 0 } }))).toBe(true);
    expect(isLive(state({ timer: { duration: MIN, run: { plan, startedAt: null, accumulated: 5 } } }))).toBe(false);
  });
});

describe('the boundaries of a countdown', () => {
  const plan = buildPlan(25 * MIN, intervals);

  it('names the moment the next period ends, and when an earlier one did', () => {
    const run = running(plan, 27 * MIN);
    expect(nextBoundaryAt(run, NOW)).toBe(NOW + 3 * MIN);
    expect(boundaryTime(run, 1)).toBe(NOW - 2 * MIN);
  });

  it('has none while paused or over', () => {
    expect(nextBoundaryAt({ plan, startedAt: null, accumulated: MIN }, NOW)).toBeNull();
    expect(nextBoundaryAt(running(plan, 90 * MIN), NOW)).toBeNull();
    expect(boundaryTime({ plan, startedAt: null }, 1)).toBeNull();
  });
});

describe('formatDuration', () => {
  it('writes hours only when there are some', () => {
    expect(formatDuration(5 * MIN + 7000)).toBe('05:07');
    expect(formatDuration(61 * MIN)).toBe('1:01:00');
    expect(formatDuration(-5)).toBe('00:00');
  });

  it('rounds a countdown up, so it reads zero only when it is over', () => {
    expect(formatDuration(9001, { roundUp: true })).toBe('00:10');
    expect(formatDuration(9001)).toBe('00:09');
  });
});

describe('the readouts', () => {
  const plan = buildPlan(10 * MIN);
  const countdown = state({ timer: { duration: 10 * MIN, run: running(plan, MIN) }, stopwatch: { startedAt: NOW - 3000, accumulated: 0 } });

  it('put a countdown that is going first, then a running stopwatch, else nothing', () => {
    expect(liveReadout(countdown, NOW)).toEqual({ which: 'timer', status: 'running', text: '09:00' });
    expect(liveReadout({ ...countdown, timer: state().timer }, NOW)).toEqual({ which: 'stopwatch', status: 'running', text: '00:03' });
    expect(liveReadout(state(), NOW)).toBeNull();
  });

  it('show each mode at rest and on the way', () => {
    expect(readoutOf('timer', state(), settings, NOW)).toEqual({ which: 'timer', status: 'idle', text: '10:00' });
    expect(readoutOf('timer', countdown, settings, NOW)).toEqual({ which: 'timer', status: 'running', text: '09:00' });
    expect(readoutOf('stopwatch', state({ stopwatch: { startedAt: null, accumulated: 4000 } }), settings, NOW))
      .toEqual({ which: 'stopwatch', status: 'paused', text: '00:04' });
    expect(readoutOf('clock', state(), settings, new Date(2026, 0, 1, 15, 5).getTime(), false)).toEqual({ which: 'clock', status: 'idle', text: '15:05' });
  });
});
