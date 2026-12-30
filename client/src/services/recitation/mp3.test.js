import { describe, expect, it } from 'vitest';
import { durationMs, readHeader } from './mp3';

const ascii = (text) => [...text].map((c) => c.charCodeAt(0));
// `parts`: [offset, bytes] pairs, laid over zeros.
const file = (length, ...parts) => {
  const bytes = new Uint8Array(length);
  for (const [at, part] of parts) bytes.set(part, at);
  return bytes;
};
const MPEG1_STEREO = [0xff, 0xfb, 0x90, 0x64]; // 128 kbps, 44.1 kHz
const MPEG2_MONO = [0xff, 0xf3, 0x84, 0xc4];   // 64 kbps, 24 kHz

describe('readHeader', () => {
  it('reads the format of the first frame', () => {
    expect(readHeader(file(400, [0, MPEG1_STEREO]))).toMatchObject({
      audioStart: 0, kbps: 128, sampleRate: 44100, samplesPerFrame: 1152, frames: null,
    });
    expect(readHeader(file(400, [0, MPEG2_MONO]))).toMatchObject({ kbps: 64, sampleRate: 24000, samplesPerFrame: 576 });
  });

  it('skips an ID3 tag, and whatever is between it and the first frame', () => {
    const tag = [...ascii('ID3'), 4, 0, 0, 0, 0, 1, 2]; // 1 × 128 + 2 bytes after its own ten
    expect(readHeader(file(400, [0, tag], [20, MPEG1_STEREO], [150, MPEG1_STEREO])).audioStart).toBe(150);
  });

  it('reads the frame count and the padding that LAME notes', () => {
    const info = [...ascii('Info'), 0, 0, 0, 1, 0, 0, 1, 44];                 // 300 frames
    const lame = [...ascii('LAME3.100'), ...Array(12).fill(0), 0x24, 0x05, 0x6c]; // 576 and 1388 samples
    const header = readHeader(file(400, [0, MPEG1_STEREO], [36, info], [156, lame]));
    expect(header).toMatchObject({ frames: 300, delay: 576, padding: 1388 });
  });

  it('is null when there is no audio in the bytes', () => {
    expect(readHeader(file(400))).toBeNull();
    expect(readHeader(file(400, [0, [0xff, 0xfb, 0xf0, 0x64]]))).toBeNull(); // no such bitrate
    expect(readHeader(file(400, [0, [0xff, 0xfd, 0x90, 0x64]]))).toBeNull(); // layer II
  });
});

describe('durationMs', () => {
  const header = { audioStart: 100, kbps: 128, sampleRate: 44100, samplesPerFrame: 1152, frames: null, delay: 0, padding: 0 };

  it('is exact with a frame count: the frames less what the player trims', () => {
    expect(durationMs({ ...header, frames: 300, delay: 576, padding: 1024 }, 1, file(0))).toBeCloseTo(7800.45, 2);
  });
  it('is estimated from the size without one, an ID3v1 tag at the end left out', () => {
    expect(durationMs(header, 16100, file(200))).toBe(1000);
    expect(durationMs(header, 16228, file(200, [72, ascii('TAG')]))).toBe(1000);
  });
});
