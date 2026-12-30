// The commentary on a verse, from whichever source its edition uses (data/tafsirEditions.js).
//
// Every request has a deadline (fetchJSON), and only a checked answer is kept: one that failed, timed out or
// brought back something unexpected is asked for again next time instead of being remembered (M-14).
import { fetchJSON } from '../utils/fetchWithTimeout';
import { LruCache } from '../utils/lruCache';
import { ayahCount } from '../utils/verseIndex';

const ALQURAN_API = 'https://api.alquran.cloud/v1';
const TAFSIR_CDN = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir';
// hefzmoyaser's backend, which the browser may call (`access-control-allow-origin: *`). It insists on two
// things: `riwaya` must be the INTEGER 1 (Hafs), and without an explicit `Accept: application/json` a
// refusal comes back as a redirect to an HTML page instead of a 422. It allows 180 requests a minute, which
// one per verse read stays far below.
const HEFZ_API = 'https://newapi.hefzmoyaser.net/api';
const HAFS = 1;

// The caches are bounded (L-15): a long session steps through hundreds of pages and thousands of verses.
// Pages: as many as the mushaf keeps (mushaf/pages.js), two turns either way of a spread several times over.
// Verses: one entry of the long books runs to 20–32 K characters, and working out how far a passage goes
// reads up to 24 neighbours. 200 holds this passage and several before it, a few MB at worst.
export const PAGES_KEPT = 40;
export const VERSES_KEPT = 200;

// A reader that answers from memory what it has read before.
const remembering = (max, keyOf, read) => {
  const cache = new LruCache(max);
  return async (...args) => {
    const key = keyOf(...args);
    if (cache.has(key)) return cache.get(key);
    const answer = await read(...args);
    cache.set(key, answer);
    return answer;
  };
};
const addressOf = (book, { surahNumber, ayahNumber }) => `${book}:${surahNumber}:${ayahNumber}`;

// The texts of a page's verses. The API sometimes starts the first with a byte-order mark.
const fetchPage = remembering(PAGES_KEPT, (edition, page) => `${edition}:${page}`, async (edition, page) => {
  const { data } = await fetchJSON(`${ALQURAN_API}/page/${page}/${edition}`) ?? {};
  if (!Array.isArray(data?.ayahs)) throw new Error('Unexpected page payload');
  return data.ayahs.map((ayah) => ({ ...ayah, text: ayah.text.replaceAll('\uFEFF', '') }));
});

const fetchVerse = remembering(VERSES_KEPT, addressOf, async (slug, { surahNumber, ayahNumber }) => {
  const data = await fetchJSON(`${TAFSIR_CDN}/${slug}/${surahNumber}/${ayahNumber}.json`);
  // Kept, anything but a string would pin an empty panel on this verse for the rest of the session.
  if (typeof data?.text !== 'string') throw new Error('Unexpected tafsir payload');
  return data.text;
});

// hefzmoyaser gives HTML fragments: <br /> throughout, and <p>…</p> in the longer books. The panel renders
// plain text (never dangerouslySetInnerHTML: this is somebody else's content), so the breaks become line
// breaks, any other tag goes, and the few entities that show up are decoded.
const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
export const textOfHtml = (html) => String(html ?? '')
  .replace(/\r\n?/g, '\n')
  // With the white space after a tag. The source writes "<br />\r\n", and keeping both would make every
  // line break read as a paragraph's.
  .replace(/<br\s*\/?>[ \t\n]*/gi, '\n')
  .replace(/<\/p\s*>[ \t\n]*/gi, '\n\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/gi, (entity) => ENTITIES[entity.toLowerCase()])
  .replace(/[ \t]+\n/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const fetchHefzVerse = remembering(VERSES_KEPT, addressOf, async (bookId, { surahNumber, ayahNumber }) => {
  const query = `chapter=${surahNumber}&verse=${ayahNumber}&book_id=${bookId}&riwaya=${HAFS}`;
  const answer = await fetchJSON(`${HEFZ_API}/tafsir/show?${query}`, { headers: { Accept: 'application/json' } });
  const text = textOfHtml(answer?.data?.tafsir);
  if (!text) throw new Error('Empty tafsir');
  return text;
});

const readFrom = {
  page: async ({ edition }, { id, page }) => (await fetchPage(edition, page)).find(({ number }) => number === id)?.text ?? '',
  verse: ({ slug }, verse) => fetchVerse(slug, verse),
  hefz: ({ bookId, slug }, verse) => fetchHefzVerse(bookId, verse).catch(() => fetchVerse(slug, verse)),
};

// The text on one verse: { id: the global ayah number, page, surahNumber, ayahNumber }.
export const fetchTafsir = (edition, verse) => readFrom[edition.source](edition, verse);

// No edition groups anything like this many verses.
const FARTHEST = 12;

// The verses the text of this one covers, { from, to }.
//
// A classical tafsir comments on a PASSAGE, not on one verse at a time, and the CDN hands back that same
// block for every verse in it. Verified by comparing runs of neighbouring verses: al-Baghawi, al-Qurtubi,
// at-Tabari and Ibn Kathir group, while As-Sa'di and the i'rab are per verse. It is the books' own
// structure, and no amount of asking again splits it; the honest answer is to SAY which verses a block
// covers. The other sources are strictly per verse, so only 'verse' editions are looked at.
//
// Goes outward from the verse while the neighbour's text is the same to the byte. What it reads is kept, so
// the rest of the passage is there before the reader steps into it.
export const findTafsirRun = async ({ source, slug }, { surahNumber, ayahNumber }, text) => {
  const isSame = async (neighbour) => {
    if (neighbour < 1 || neighbour > ayahCount(surahNumber)) return false;
    try {
      return (await fetchVerse(slug, { surahNumber, ayahNumber: neighbour })) === text;
    } catch {
      return false;
    }
  };
  const lastSame = async (step) => {
    let at = ayahNumber;
    while (Math.abs(at - ayahNumber) < FARTHEST && await isSame(at + step)) at += step;
    return at;
  };
  if (source !== 'verse' || !text) return { from: ayahNumber, to: ayahNumber };
  return { from: await lastSame(-1), to: await lastSame(1) };
};
