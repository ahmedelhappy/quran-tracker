// Where a verse's recitation is (data/reciters.js has the two sources, and what was checked about them).
// A verse is its global ayah number.
import { getReciter } from '../../data/reciters';
import { keyOfOrd } from '../../utils/verseIndex';

const AUDIO_CDN = 'https://cdn.islamic.network/quran/audio';
const EVERYAYAH = 'https://everyayah.com/data';

// everyayah's files are named by surah and ayah, three digits each ("086013").
const everyayahUrl = ({ everyayah }, ord) => {
  if (!everyayah) return null;
  const name = keyOfOrd(ord).split(':').map((number) => number.padStart(3, '0')).join('');
  return `${EVERYAYAH}/${everyayah}/${name}.mp3`;
};

// The first source.
//
// A CDN address ends in a bare "?". The CDN serves the very same file for it (the same edge object, either
// way round; measured 2026-10-13), but to the browser it is another cache key, and that is the point. The
// warm-up used to GET these files, which this CDN answers GZIP-ENCODED. An <audio> element that later found
// that copy in the HTTP cache revalidated it (one weak ETag for both encodings, so a 304), was handed the
// compressed length, and stopped early: 0.7–24% of the file never played (Hani ar-Rifai's 112:1 lost its
// last 0.84 s, words included). Those copies sit in listeners' caches for up to 70 days, renewed by every
// revalidation; the "?" leaves them behind for good.
export const verseFile = (reciterId, ord) => {
  const reciter = getReciter(reciterId);
  return reciter.cdn
    ? `${AUDIO_CDN}/${reciter.cdn}/${reciter.id}/${ord}.mp3?`
    : everyayahUrl(reciter, ord);
};

// The second one, or null: he has none, or his first already is everyayah.
export const secondVerseFile = (reciterId, ord) => {
  const reciter = getReciter(reciterId);
  return reciter.cdn ? everyayahUrl(reciter, ord) : null;
};

// A copy the page may READ, for measuring its edges (verseEdges.js), or null for the reciters who are on
// the CDN alone: it sends no CORS headers.
export const readableVerseFile = (reciterId, ord) => everyayahUrl(getReciter(reciterId), ord);

// How the warm-up asks for a file it only wants the source's edge to have ready (cdnWarmUp.js). HEAD for
// the CDN: it warms the edge exactly as a GET does (a cold object: HEAD → MISS, the next GET → HIT, 5 of 5)
// and has no body, so nothing gzip-encoded is left in the HTTP cache. everyayah sends its MP3s uncompressed.
export const warmUpMethod = (reciterId) => (getReciter(reciterId).cdn ? 'HEAD' : 'GET');
