import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const jsonResponse = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const verse = (surahNumber, ayahNumber, id = 1, page = 1) => ({ surahNumber, ayahNumber, id, page });
const SAADI = { source: 'verse', slug: 'ar-tafseer-al-saddi' };
const MUYASSAR = { source: 'page', edition: 'ar.muyassar' };
const AYSAR = { source: 'hefz', bookId: 11, slug: 'abu-bakr-jabir-al-jazairi' };

// Each test gets a fresh module, so its caches start empty.
let api;
beforeEach(async () => {
  vi.resetModules();
  api = await import('./tafsir');
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
const stub = (fetch) => { vi.stubGlobal('fetch', fetch); return fetch; };

describe('the caches are bounded (L-15)', () => {
  it('a long session keeps only the most recent verses', async () => {
    const fetch = stub(vi.fn(async (url) => jsonResponse({ text: `tafsir of ${url}` })));
    const n = api.VERSES_KEPT;
    expect(n).toBe(200);
    // n + 50 distinct verses, oldest first.
    for (let a = 1; a <= n + 50; a++) await api.fetchTafsir(SAADI, verse(2, a));
    expect(fetch).toHaveBeenCalledTimes(n + 50);
    // The most recent n are still there…
    await api.fetchTafsir(SAADI, verse(2, n + 50));
    await api.fetchTafsir(SAADI, verse(2, 51));
    expect(fetch).toHaveBeenCalledTimes(n + 50);
    // …the oldest were let go, and are fetched again when asked for.
    await api.fetchTafsir(SAADI, verse(2, 1));
    expect(fetch).toHaveBeenCalledTimes(n + 51);
  });

  it('page editions keep at most PAGES_KEPT pages', async () => {
    const fetch = stub(vi.fn(async () => jsonResponse({ data: { ayahs: [{ number: 1, text: 'x' }] } })));
    const n = api.PAGES_KEPT;
    for (let p = 1; p <= n + 1; p++) await api.fetchTafsir(MUYASSAR, verse(1, 1, 1, p));
    await api.fetchTafsir(MUYASSAR, verse(1, 1, 1, n + 1)); // kept
    await api.fetchTafsir(MUYASSAR, verse(1, 1, 1, 1));     // let go: fetched again
    expect(fetch).toHaveBeenCalledTimes(n + 2);
  });
});

describe('the caches keep only what really arrived (M-14)', () => {
  it('a timed-out request is not kept: the next ask fetches again', async () => {
    vi.useFakeTimers();
    let calls = 0;
    stub(vi.fn((url, { signal }) => {
      calls += 1;
      if (calls === 1) {
        return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))));
      }
      return Promise.resolve(jsonResponse({ text: 'commentary' }));
    }));
    const outcome = expect(api.fetchTafsir(SAADI, verse(2, 255))).rejects.toMatchObject({ name: 'RequestTimeoutError' });
    await vi.advanceTimersByTimeAsync(15_000);
    await outcome;
    await expect(api.fetchTafsir(SAADI, verse(2, 255))).resolves.toBe('commentary');
    await expect(api.fetchTafsir(SAADI, verse(2, 255))).resolves.toBe('commentary');
    expect(calls).toBe(2); // the answer is kept; the timeout was not
  });

  it('an unexpected payload is an error, not an empty panel for the session', async () => {
    stub(vi.fn()
      .mockResolvedValueOnce(jsonResponse({ nothing: true }))
      .mockResolvedValueOnce(jsonResponse({ text: 'second try' })));
    await expect(api.fetchTafsir(SAADI, verse(1, 1))).rejects.toThrow('Unexpected tafsir payload');
    await expect(api.fetchTafsir(SAADI, verse(1, 1))).resolves.toBe('second try');
  });

  it('a failed page is not kept', async () => {
    const fetch = stub(vi.fn()
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse({ data: { ayahs: [{ number: 1, text: '\uFEFFبِسْمِ' }] } })));
    await expect(api.fetchTafsir(MUYASSAR, verse(1, 1))).rejects.toMatchObject({ status: 500 });
    await expect(api.fetchTafsir(MUYASSAR, verse(1, 1))).resolves.toBe('بِسْمِ'); // the byte-order mark is gone
    await api.fetchTafsir(MUYASSAR, verse(1, 1));
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('fetchTafsir', () => {
  it("takes the verse's own text out of its page, and none when it isn't there", async () => {
    stub(vi.fn(async () => jsonResponse({ data: { ayahs: [{ number: 7, text: 'a' }, { number: 8, text: 'b' }] } })));
    await expect(api.fetchTafsir(MUYASSAR, verse(2, 1, 8, 2))).resolves.toBe('b');
    await expect(api.fetchTafsir(MUYASSAR, verse(2, 9, 16, 2))).resolves.toBe('');
  });

  it('falls back to the CDN copy when hefzmoyaser fails or has nothing', async () => {
    stub(vi.fn(async (url) => (url.includes('hefzmoyaser')
      ? jsonResponse({ data: { tafsir: '<p> </p>' } })
      : jsonResponse({ text: `from ${url.split('/').slice(-3).join('/')}` }))));
    await expect(api.fetchTafsir(AYSAR, verse(36, 41))).resolves.toBe('from abu-bakr-jabir-al-jazairi/36/41.json');
  });
});

describe('textOfHtml', () => {
  it('turns breaks into lines and drops every other tag', () => {
    expect(api.textOfHtml('<p>one<br />\r\ntwo</p>\r\n<p><b>three</b> &amp; four&nbsp;</p>')).toBe('one\ntwo\n\nthree & four');
    expect(api.textOfHtml(null)).toBe('');
  });
});

describe('findTafsirRun', () => {
  const passage = { 40: 'x', 41: 'same', 42: 'same', 43: 'same', 44: 'y' };
  it('finds the verses that share a text, on both sides', async () => {
    stub(vi.fn(async (url) => jsonResponse({ text: passage[url.match(/(\d+)\.json/)[1]] })));
    await expect(api.findTafsirRun(SAADI, verse(36, 42), 'same')).resolves.toEqual({ from: 41, to: 43 });
  });
  it('stops at a neighbour that cannot be read, and at the ends of the surah', async () => {
    stub(vi.fn(async (url) => (url.endsWith('/3.json') ? jsonResponse({}, 500) : jsonResponse({ text: 'same' }))));
    await expect(api.findTafsirRun(SAADI, verse(112, 1), 'same')).resolves.toEqual({ from: 1, to: 2 });
  });
  it('asks for nothing where an edition has a text per verse', async () => {
    const fetch = stub(vi.fn());
    await expect(api.findTafsirRun(MUYASSAR, verse(36, 42), 'text')).resolves.toEqual({ from: 42, to: 42 });
    await expect(api.findTafsirRun(SAADI, verse(36, 42), '')).resolves.toEqual({ from: 42, to: 42 });
    expect(fetch).not.toHaveBeenCalled();
  });
});
