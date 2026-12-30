import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { timerStatus } from '../../utils/timerCore';
import { TimerStore } from './timerStore';

vi.mock('../chime', () => ({ unlockChime: vi.fn() }));

const MINUTE = 60000;
const saved = () => JSON.parse(localStorage.getItem('timerState'));
const statusOf = (store) => timerStatus(store.getState().timer.run, Date.now());
// Another tab's write, as the browser tells of it.
const fromAnotherTab = (key, value) => {
  const newValue = JSON.stringify(value);
  localStorage.setItem(key, newValue);
  window.dispatchEvent(new StorageEvent('storage', { key, newValue, storageArea: localStorage }));
};

describe('TimerStore', () => {
  let stops;
  const open = () => {
    const store = new TimerStore();
    const events = [];
    stops.push(store.attach(), store.onEvent((event) => events.push(event)));
    return { store, events };
  };
  beforeEach(() => {
    stops = [];
    localStorage.clear();
    vi.useFakeTimers({ now: Date.parse('2026-12-30T10:00:00Z') });
  });
  afterEach(() => {
    stops.forEach((stop) => stop());
    vi.useRealTimers();
  });

  it('counts by the clock, through a pause', async () => {
    const { store } = open();
    store.startStopwatch();
    await vi.advanceTimersByTimeAsync(5000);
    store.pauseStopwatch();
    await vi.advanceTimersByTimeAsync(60000);
    store.startStopwatch();
    await vi.advanceTimersByTimeAsync(2000);
    store.pauseStopwatch();
    expect(store.getState().stopwatch).toEqual({ startedAt: null, accumulated: 7000 });
    store.resetStopwatch();
    expect(saved().stopwatch).toEqual({ startedAt: null, accumulated: 0 });
  });

  it('starts, pauses, goes on and ends, and says so once', async () => {
    const { store, events } = open();
    store.setDuration(MINUTE);
    store.setMode('clock');
    store.startTimer();
    await vi.advanceTimersByTimeAsync(20000);
    store.pauseTimer();
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(statusOf(store)).toBe('paused');
    expect(events).toEqual([]);
    store.startTimer();
    await vi.advanceTimersByTimeAsync(40100);
    expect(statusOf(store)).toBe('done');
    expect(events.map(({ type, kind, done }) => [type, kind, done])).toEqual([['phaseEnd', 'focus', true], ['announce', 'focus', true]]);
    expect(store.getState().mode).toBe('timer'); // its end is what is shown
    expect(saved().timer.run.announced).toBe(1);
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(events).toHaveLength(2);
    store.resetTimer();
    expect(saved().timer.run).toBeNull();
  });

  it('goes through the focus periods and the breaks', async () => {
    const { store, events } = open();
    store.updateSettings({ intervals: { enabled: true, breakMin: 1, rounds: 2 } });
    store.setDuration(2 * MINUTE);
    store.startTimer();
    await vi.advanceTimersByTimeAsync(5 * MINUTE + 100);
    expect(events.filter(({ type }) => type === 'phaseEnd').map(({ kind, done }) => [kind, done])).toEqual([['focus', false], ['break', false], ['focus', true]]);
  });

  it('keeps the plan it started with', () => {
    const { store } = open();
    store.startTimer();
    store.setDuration(5 * MINUTE);
    expect(store.getState().timer.duration).toBe(10 * MINUTE);
  });

  it('goes on after a reload, and does not repeat an end that was announced', async () => {
    const first = open();
    first.store.setDuration(MINUTE);
    first.store.startTimer();
    await vi.advanceTimersByTimeAsync(10000);
    stops.splice(0).forEach((stop) => stop());
    const { store, events } = open();
    expect(statusOf(store)).toBe('running');
    await vi.advanceTimersByTimeAsync(50100);
    expect(events).toHaveLength(2);
    stops.splice(0).forEach((stop) => stop());
    expect(open().events).toEqual([]);
  });

  it('notes an end that passed long ago, without a chime', async () => {
    const run = { id: 'r1', plan: [{ kind: 'focus', ms: MINUTE, round: 1, rounds: 1 }], startedAt: Date.now() - 10 * MINUTE, accumulated: 0, announced: 0 };
    localStorage.setItem('timerState', JSON.stringify({ mode: 'timer', timer: { duration: MINUTE, run } }));
    const { events } = open();
    await vi.advanceTimersByTimeAsync(2000);
    expect(saved().timer.run.announced).toBe(1);
    expect(events).toEqual([]);
  });

  it('follows another tab, and does not undo what it did', async () => {
    const { store, events } = open();
    const heard = vi.fn();
    stops.push(store.subscribe(heard));
    store.setDuration(MINUTE);
    store.startTimer();
    fromAnotherTab('timerState', { ...saved(), timer: { duration: MINUTE, run: null } });
    expect(statusOf(store)).toBe('idle');
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(events).toEqual([]);
    fromAnotherTab('timerSettings', { volume: 0.2 });
    expect(store.getSettings()).toMatchObject({ volume: 0.2, chime: true });
    expect(heard).toHaveBeenCalled();
  });

  it('ticks only while a running time is on screen', async () => {
    const { store } = open();
    const tick = vi.fn();
    const stop = store.subscribeLive(tick);
    await vi.advanceTimersByTimeAsync(1000);
    expect(tick).toHaveBeenCalledTimes(4);
    stop();
    await vi.advanceTimersByTimeAsync(1000);
    expect(tick).toHaveBeenCalledTimes(4);
  });

  it('puts what is odd in storage back to its default', () => {
    localStorage.setItem('timerState', JSON.stringify({ mode: 'sundial', stopwatch: { accumulated: -5 }, timer: { duration: 'long', run: { plan: [{ kind: 'nap', ms: 5 }] } } }));
    localStorage.setItem('timerSettings', JSON.stringify({ volume: 9, chime: 'yes', intervals: { rounds: 99, breakMin: 0 } }));
    const store = new TimerStore();
    expect(store.getState()).toEqual({ mode: 'timer', stopwatch: { startedAt: null, accumulated: 0 }, timer: { duration: 10 * MINUTE, run: null } });
    expect(store.getSettings()).toMatchObject({ volume: 1, chime: true, intervals: { enabled: false, rounds: 20, breakMin: 1 } });
  });
});
