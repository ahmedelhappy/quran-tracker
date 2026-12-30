import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VersePlayer } from './versePlayer';

vi.mock('./cdnWarmUp', () => ({ touchVerse: vi.fn() }));
vi.mock('./files', () => ({
  verseFile: (reciter, ord) => `cdn/${reciter}/${ord}`,
  secondVerseFile: (reciter, ord) => (reciter === 'only-cdn' ? null : `second/${reciter}/${ord}`),
}));

// An <audio> element as far as the player can tell. `answer` is what play() does.
const element = () => ({
  src: '', paused: true, ended: false, currentTime: 0, readyState: 0, playbackRate: 1, defaultPlaybackRate: 1,
  loads: [], answer: () => Promise.resolve(),
  load() { this.loads.push(this.src); this.playbackRate = this.defaultPlaybackRate; },
  play() { this.paused = false; return this.answer(); },
  pause() { this.paused = true; },
  removeAttribute() { this.src = ''; },
});

let on, player, a, b;
const aim = (now) => player.sync({ ord: null, playing: true, reciter: 'r', rate: 1, ...now });
const arrive = (el) => { el.readyState = 4; player.markReady(el); };

beforeEach(() => {
  vi.useFakeTimers();
  on = { buffering: vi.fn(), failed: vi.fn(), stopped: vi.fn() };
  player = new VersePlayer(on);
  [a, b] = [element(), element()];
  player.attach[0](a);
  player.attach[1](b);
});
afterEach(() => vi.useRealTimers());

describe('changing verse', () => {
  it('loads the verse and plays it, then hands over to the element that has the next one ready', () => {
    aim({ ord: 5 }); player.show(5);
    expect([a.src, a.paused]).toEqual(['cdn/r/5', false]);
    arrive(a);
    player.prepare(6);
    expect([b.src, b.paused]).toEqual(['cdn/r/6', true]);
    arrive(b);
    aim({ ord: 6 }); player.show(6);
    expect(player.activeEl).toBe(b);
    expect([a.paused, b.paused, b.loads.length]).toEqual([true, false, 1]); // not fetched again
  });

  it('never hands over to an element that did not get its verse', () => {
    aim({ ord: 5 }); player.show(5); arrive(a);
    player.prepare(6);
    aim({ ord: 6 }); player.show(6);
    expect(player.activeEl).toBe(a);
    expect(a.src).toBe('cdn/r/6');
    expect(b.src).toBe('');
  });

  it('takes a verse started ahead as it is, and takes back one started for nothing', () => {
    aim({ ord: 5 }); player.show(5); arrive(a); player.prepare(6); arrive(b);
    player.early = { idx: 1, ord: 6 }; player.start(1, 6); b.currentTime = 0.05;
    aim({ ord: 6 }); player.show(6);
    expect([player.activeEl === b, b.currentTime]).toEqual([true, 0.05]); // no rewind

    player.prepare(7); arrive(a);
    player.early = { idx: 0, ord: 7 }; player.start(0, 7); a.currentTime = 0.05;
    aim({ ord: 20 }); player.show(20);
    expect([a.src, b.src].includes('cdn/r/20')).toBe(true);
    expect(player.early).toBeNull();
  });

  it('keeps the chosen speed through a load', () => {
    aim({ ord: 5, rate: 1.5 }); player.show(5);
    expect(a.playbackRate).toBe(1.5);
  });
});

describe('a load that fails', () => {
  const failTimes = (n) => { for (let i = 0; i < n; i++) { player.onError(player.activeEl); vi.advanceTimersByTime(5000); } };

  it('is tried again quietly, and says so only while the reader waits', () => {
    aim({ ord: 5 }); player.show(5);
    player.onError(a);
    expect(on.buffering).toHaveBeenLastCalledWith(true);
    expect(on.failed).not.toHaveBeenCalledWith(true);
    vi.advanceTimersByTime(400);
    expect(a.loads).toEqual(['cdn/r/5', 'cdn/r/5']);
  });

  it('goes to the second source when the CDN is spent, and only then gives up', () => {
    aim({ ord: 5 }); player.show(5);
    failTimes(7);
    expect(a.src).toMatch(/^second\//);
    expect(on.failed).not.toHaveBeenCalledWith(true);
    failTimes(3);
    expect(on.failed).toHaveBeenLastCalledWith(true);
    expect(on.stopped).toHaveBeenCalledOnce();
  });

  it('a preload fails in silence', () => {
    aim({ ord: 5 }); player.show(5); arrive(a); on.buffering.mockClear(); on.failed.mockClear();
    player.prepare(6);
    for (let i = 0; i < 6; i++) { player.onError(b); vi.advanceTimersByTime(5000); }
    expect(on.buffering).not.toHaveBeenCalled();
    expect(on.failed).not.toHaveBeenCalled();
    expect(b.loads.length).toBe(4); // the first and three more
  });

  it('an old retry does not bring back a verse the reader has left', () => {
    aim({ ord: 5 }); player.show(5);
    player.onError(a);
    aim({ ord: 90 }); player.show(90);
    vi.advanceTimersByTime(5000);
    expect(a.src).toBe('cdn/r/90');
  });

  it('pressing play after giving up starts over', () => {
    aim({ ord: 5, reciter: 'only-cdn' }); player.show(5);
    failTimes(7);
    expect(on.failed).toHaveBeenLastCalledWith(true);
    const before = a.loads.length;
    player.resume();
    expect(a.loads.length).toBe(before + 1);
    expect(on.failed).toHaveBeenLastCalledWith(false);
  });
});

it('a play the browser blocks stops the recitation instead of retrying', async () => {
  a.answer = () => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' }));
  aim({ ord: 5 }); player.show(5);
  await vi.advanceTimersByTimeAsync(0);
  expect(on.stopped).toHaveBeenCalledOnce();
  expect(a.loads.length).toBe(1);
});

it('an element that went quiet is treated as failed; one with audio is nudged', () => {
  aim({ ord: 5 }); player.show(5);
  vi.advanceTimersByTime(3000);
  player.checkForStall();
  expect(on.buffering).toHaveBeenLastCalledWith(true);
  vi.advanceTimersByTime(400);
  arrive(a); a.pause();
  vi.advanceTimersByTime(3000);
  player.checkForStall();
  expect(a.paused).toBe(false);
});

it('a platform that cannot play two at once finishes the verse and stops starting early', () => {
  aim({ ord: 5 }); player.show(5); arrive(a); player.prepare(6); arrive(b);
  player.early = { idx: 1, ord: 6 }; player.start(1, 6);
  a.pause(); player.onPause(a);
  expect([a.paused, b.paused, player.canOverlap, player.early]).toEqual([false, true, false, null]);
});
