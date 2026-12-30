import { describe, expect, it } from 'vitest';
import { levelsOf, openingZeros, silenceAtEnd, silenceAtStart } from './silence';

const SPEECH = -12;
const ROOM = -70;

describe('silenceAtStart and silenceAtEnd', () => {
  it('measure the room tone before the first sound and after the last, in ms', () => {
    const levels = [ROOM, ROOM + 5, ROOM, SPEECH, ROOM, SPEECH, ROOM, ROOM];
    expect(silenceAtStart(levels)).toBe(30);
    expect(silenceAtEnd(levels)).toBe(20);
  });
  it('take a recording with no quiet edge as no silence', () => {
    expect(silenceAtStart([-30, -28, -31])).toBe(0);
    expect(silenceAtEnd([-30, -28, -31])).toBe(0);
  });
  it('take an end that is room tone throughout as silent but for one window', () => {
    expect(silenceAtEnd([ROOM, ROOM + 3, ROOM + 1])).toBe(20);
  });
  it('are 0 for nothing at all', () => {
    expect(silenceAtStart([])).toBe(0);
    expect(silenceAtEnd([])).toBe(0);
  });
});

describe('what a buffer holds', () => {
  const buffer = (...channels) => ({
    sampleRate: 1000, length: channels[0].length, numberOfChannels: channels.length, getChannelData: (i) => channels[i],
  });
  it('counts the exact zeros it opens with, in both channels', () => {
    expect(openingZeros(buffer([0, 0, 0, 0.1], [0, 0, 0.2, 0]))).toBe(2);
    expect(openingZeros(buffer([0, 0]))).toBe(2);
  });
  it('gives the level of each full window of 10 ms, the channels mixed', () => {
    const loud = Array(25).fill(1);
    const [first, ...rest] = levelsOf(buffer(loud, loud.map(() => 0)));
    expect(first).toBeCloseTo(-6.02, 2);
    expect(rest).toHaveLength(1);
    expect(levelsOf(buffer(loud), 10, 20)).toHaveLength(1);
  });
});
