// The glyph fonts of the mushaf, one small font per page ("QCF"), self-hosted under /public/fonts/qcf/.
//
// A page's font goes through three steps: its bytes are fetched, they are DECODED into a FontFace
// (parsed and checked, off the critical path), and the face is REGISTERED with document.fonts so text
// can use it. Registering is the step with a cost to the whole document (the browser re-checks the text
// styles of everything on screen), so it is not done for every neighbour: a face waits decoded until its
// page is drawn, and is registered then, synchronously, in the frame that has to lay out the new page
// anyway. (Registering the neighbours' faces all at once in an earlier prefetch took /library's blocking
// time from 230 to 510 ms.) The one exception is the page most likely to be turned to next, which is
// PRIMED ahead in small idle steps.
import { fetchWithTimeout, HttpStatusError } from '../../utils/fetchWithTimeout';
import { LruCache } from '../../utils/lruCache';

const FONT_VERSION = 'v1';
// Decoded faces cost only memory (~80 KB of font each): enough for two turns either way of a spread plus
// some slack. Registered ones are capped too: a long session must not grow document.fonts to 604.
const MAX_DECODED = 16;
const MAX_REGISTERED = 12;

const decoded = new LruCache(MAX_DECODED); // page → a loaded FontFace, not registered yet
const registered = new Map(); // page → its FontFace in document.fonts, the one shown last at the end
const decoding = new Map(); // page → the decoding on its way, so callers share one
const primed = new Set(); // pages whose face has been laid out once

export const mushafFontFamily = (page) => `QCF_P${page}`;
const hasFontFaces = () => typeof FontFace !== 'undefined' && typeof document !== 'undefined' && !!document.fonts;

// Whether a page's font can be used right now, with no waiting: registerPageFont finishes the job
// synchronously.
export const isPageFontReady = (page) => !hasFontFaces() || registered.has(page) || decoded.has(page);

// The bytes are read here, rather than by a url() source, so that a face can be made ahead of time and
// handed to document.fonts later in one synchronous step.
const decode = async (page) => {
  const url = `/fonts/qcf/${FONT_VERSION}/p${page}.woff2`;
  const bytes = await fetchWithTimeout(url, {
    read: (res) => {
      if (!res.ok) throw new HttpStatusError(url, res.status);
      return res.arrayBuffer();
    },
  });
  const face = await new FontFace(mushafFontFamily(page), bytes).load();
  if (!registered.has(page)) decoded.set(page, face);
};

// Fetches and decodes a page's font WITHOUT registering it. Resolves either way, to whether the face is
// ready, so a failure never holds a turn up. Nothing about one is remembered: the next ask (the page's
// arrival, at the latest) tries again.
export const decodePageFont = (page) => {
  if (isPageFontReady(page)) return Promise.resolve(true);
  if (!decoding.has(page)) {
    decoding.set(page, decode(page).then(() => true, () => false).finally(() => decoding.delete(page)));
  }
  return decoding.get(page);
};

// Unregisters the faces furthest from `page`, down to the cap. Never `page` or the ones either side of
// it (in a spread the other half is one of those), nor the last few registered: after a jump, those
// include the page still sliding out in the turn animation. Removing a face re-checks styles just as
// adding one does, so it is done in the step that registers the arriving page: one style pass, not two.
const trimRegistered = (page) => {
  const pages = [...registered.keys()];
  const recent = pages.slice(-4);
  const distance = (p) => Math.abs(p - page);
  pages
    .filter((p) => distance(p) > 1 && !recent.includes(p))
    .sort((a, b) => distance(b) - distance(a))
    .slice(0, Math.max(0, pages.length - MAX_REGISTERED))
    .forEach((p) => {
      document.fonts.delete(registered.get(p));
      registered.delete(p);
      primed.delete(p);
    });
};

// Hands a decoded face to document.fonts. Synchronous, so a page whose font is ready can be drawn in the
// very frame it is turned to.
export const registerPageFont = (page) => {
  if (!hasFontFaces()) return;
  const known = registered.get(page);
  const face = known ?? decoded.get(page);
  if (!face) return;
  registered.delete(page);
  registered.set(page, face); // at the end: shown last
  if (known) return;
  decoded.delete(page);
  document.fonts.add(face);
  trimRegistered(page);
};

// Loads (if needed) and registers a page's font. Resolves even on failure, so the page is still drawn (in
// the fallback font) rather than never.
export const ensurePageFont = async (page) => {
  await decodePageFont(page);
  registerPageFont(page);
};

// ── Priming: the first layout with a new font ────────────────────────────────
// A registered, decoded face still costs a lot the first time text is laid out with it: the browser
// builds its glyph and shaping data then. Measured on a turn at 4x CPU, that one layout took 188 ms for a
// page seen for the first time and 35 ms for one seen before. So the page the reader is most likely to
// turn to next has its lines laid out once, off-screen and invisible, a few per idle callback so no step
// is a long task. The real page then lays out like one already seen.
const PRIMED_PER_STEP = 3; // lines
let box = null;

// The reader's own classes, so the glyphs are set exactly as on the page.
const primingBox = () => {
  if (!box) {
    box = document.createElement('div');
    box.className = 'mushaf-page';
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:fixed;top:0;left:-10000px;width:524px;height:auto;display:block;'
      + 'visibility:hidden;pointer-events:none;contain:layout style paint';
  }
  if (!box.isConnected) document.body.appendChild(box);
  return box;
};
const drawLine = ({ words }, fontFamily) => {
  const row = document.createElement('div');
  row.className = 'mushaf-line';
  row.append(...words.map(({ charType, glyph }) => {
    const span = document.createElement('span');
    span.className = charType === 'end' ? 'mushaf-word mushaf-word--mark' : 'mushaf-word';
    span.style.fontFamily = fontFamily;
    span.textContent = glyph;
    return span;
  }));
  return row;
};

export const isPageFontPrimed = (page) => !hasFontFaces() || primed.has(page);

// Primes the font of a page whose data (`pageData`) and decoded font are in hand. `idle()` resolves in
// idle time. Resolves to whether the page ended up primed.
export const primePageFont = async (page, pageData, idle) => {
  if (isPageFontPrimed(page)) return true;
  if (!pageData || !isPageFontReady(page)) return false;
  registerPageFont(page);
  const lines = pageData.lines.filter(({ type }) => type === 'ayah');
  const stage = primingBox();
  try {
    for (let i = 0; i < lines.length; i += PRIMED_PER_STEP) {
      await idle();
      if (!registered.has(page)) return false; // trimmed away meanwhile
      stage.replaceChildren(...lines.slice(i, i + PRIMED_PER_STEP).map((line) => drawLine(line, mushafFontFamily(page))));
      void stage.offsetWidth; // lays it out now, inside this idle step
    }
  } finally {
    stage.replaceChildren();
  }
  primed.add(page);
  return true;
};
