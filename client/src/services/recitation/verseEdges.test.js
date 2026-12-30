import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// The first 12 KB of an MP3: one MPEG-1 layer III frame header (128 kbps,
// 44.1 kHz) and zeros. Long enough that the file's size is asked for next.
const head = () => {
  const b = new Uint8Array(12 * 1024);
  b.set([0xff, 0xfb, 0x90, 0x64]);
  return b;
};
// A file whose HEAD is answered with `answer`; what has been asked with HEAD since.
const stubFile = (answer) => {
  const fetch = vi.fn(async (url, { method } = {}) => (method === 'HEAD'
    ? answer
    : { ok: true, status: 206, arrayBuffer: async () => head().buffer }));
  vi.stubGlobal('fetch', fetch);
  return () => fetch.mock.calls.filter(([, init]) => init?.method === 'HEAD').length;
};

let edges;
beforeEach(async () => {
  vi.resetModules();
  edges = await import('./verseEdges');
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('measureVerse (M-14)', () => {
  it('a refused HEAD request is not remembered: the verse is measured again next time', async () => {
    const heads = stubFile({ ok: false, status: 503, headers: new Headers() });
    await edges.measureVerse('ar.alafasy', 10);
    await edges.measureVerse('ar.alafasy', 10);
    expect(edges.edgesOf('ar.alafasy', 10)).toBeUndefined();
    expect(heads()).toBe(2);
  });

  it('a file that answers but is too short to measure IS remembered', async () => {
    const heads = stubFile({ ok: true, status: 200, headers: new Headers({ 'content-length': '100' }) });
    await edges.measureVerse('ar.alafasy', 11);
    await edges.measureVerse('ar.alafasy', 11);
    expect(edges.edgesOf('ar.alafasy', 11)).toBeNull();
    expect(heads()).toBe(1);
  });

  it('asks for nothing when the page may not read the file', async () => {
    const heads = stubFile({ ok: true, status: 200, headers: new Headers() });
    await edges.measureVerse('ar.saoodshuraym', 1);
    expect(edges.edgesOf('ar.saoodshuraym', 1)).toBeNull();
    expect(heads()).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('matchesDuration', () => {
  it('takes a measurement only for a file of the same length', async () => {
    const measured = { durMs: 5000 };
    expect(edges.matchesDuration(measured, 5.03)).toBe(true);
    expect(edges.matchesDuration(measured, 5.05)).toBe(false);
    expect(edges.matchesDuration(measured, NaN)).toBe(false);
    expect(edges.matchesDuration(null, 5)).toBe(false);
  });
});
