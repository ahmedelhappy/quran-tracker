// What the two EDGES of a verse's recording sound like: the silence it opens with and the silence it ends
// with, measured by decoding just those edges.
//
// The hand-over from verse to verse (handover.js) needs this at every boundary. It may start the next verse
// early, so that it is heard the moment this one runs out; how early is capped by how much SILENCE this
// verse ends with (plus the exact zeros the next one opens with), so that even a next verse that sounded
// instantly could only ever land on silence, never on the last letter of this one. The "tight" pause
// trims those same silences down, so it needs both edges too.
//
// The CDN that serves most reciters sends no CORS headers, so its files can't be decoded in the page.
// everyayah's are byte-identical (data/reciters.js) and can. Three small requests a verse, about 28 KB: the
// first 12 KB, which also carry the encoder's notes, a HEAD for the size, and the last 16 KB. A measurement
// only counts if the length it implies is what the <audio> element reports for its own file
// (matchesDuration): where the two copies are not the same encode it is thrown away, and the hand-over
// takes no liberties.
import { fetchWithTimeout, HttpStatusError, isRequestFailure } from '../../utils/fetchWithTimeout';
import { LruCache } from '../../utils/lruCache';
import { readableVerseFile } from './files';
import { durationMs, readHeader } from './mp3';
import { levelsOf, openingZeros, silenceAtEnd, silenceAtStart, windowSamples } from './silence';

const HEAD_BYTES = 12 * 1024;
const TAIL_BYTES = 16 * 1024;
const KEPT = 64; // verses
// How far the lengths may be apart: an ID3v1 tag's worth, which a browser's size-based estimate counts as
// audio (128 bytes are 32 ms at the lowest bitrate here).
const SAME_LENGTH_MS = 40;
// The end of a file is a piece from the middle of a stream: its first frames are decoded without their bit
// reservoir, possibly as noise, and are left out.
const FRAMES_WITHOUT_RESERVOIR = 3;

const getBytes = (url, from, to) => fetchWithTimeout(url, {
  headers: { Range: `bytes=${from}-${to - 1}` },
  read: async (response) => {
    if (!response.ok) throw new HttpStatusError(url, response.status);
    return new Uint8Array(await response.arrayBuffer());
  },
});

const sizeOf = async (url) => {
  const response = await fetchWithTimeout(url, { method: 'HEAD' });
  // A refused HEAD (a 5xx while the source struggles) says nothing about the file. Thrown as a request
  // failure, so that the verse is not remembered as one that can't be measured.
  if (!response.ok) throw new HttpStatusError(url, response.status);
  return Number(response.headers.get('content-length'));
};

// At the file's own rate, so that no resampling smears the edge.
const decode = (bytes, sampleRate) => {
  const Context = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  return new Context(1, 1, sampleRate).decodeAudioData(bytes.buffer.slice(0));
};

// The levels of the file's last bytes, up to where the element stops playing: a LAME file's padding, which
// it never plays, is still in them. The windows are laid from that end backwards.
const closingLevels = async (bytes, { sampleRate, samplesPerFrame, padding }) => {
  const buffer = await decode(bytes, sampleRate);
  const end = Math.max(0, buffer.length - padding);
  const start = Math.min(end, FRAMES_WITHOUT_RESERVOIR * samplesPerFrame);
  const size = windowSamples(buffer);
  return levelsOf(buffer, end - Math.floor((end - start) / size) * size, end);
};

// All in MEDIA milliseconds (divide by the playback rate for the time on the clock), or null when it can't
// be measured. A silence is measured only as far as the bytes go.
const measure = async (url) => {
  const head = await getBytes(url, 0, HEAD_BYTES);
  const header = readHeader(head);
  if (!header) return null;
  const isWhole = head.length < HEAD_BYTES; // the file fits in one request
  const size = isWhole ? head.length : await sizeOf(url);
  if (!isWhole && !(size > HEAD_BYTES)) return null;
  const tail = isWhole ? head : await getBytes(url, Math.max(HEAD_BYTES, size - TAIL_BYTES), size);

  const opening = await decode(head, header.sampleRate);
  const zeros = openingZeros(opening);
  const levels = levelsOf(opening, zeros);
  const headZerosMs = (zeros / opening.sampleRate) * 1000;
  return {
    durMs: durationMs(header, size, tail),
    headZerosMs,
    headSilenceMs: headZerosMs + silenceAtStart(levels),
    tailSilenceMs: silenceAtEnd(isWhole ? levels : await closingLevels(tail, header)),
  };
};

// "reciter:verse" → { edges: undefined while they are being measured, null when they can't be }
const measured = new LruCache(KEPT);
const keyOf = (reciterId, ord) => `${reciterId}:${ord}`;

// Measures the edges of a verse, once.
export const measureVerse = async (reciterId, ord) => {
  const key = keyOf(reciterId, ord);
  if (measured.has(key)) return;
  const url = readableVerseFile(reciterId, ord);
  const entry = { edges: undefined };
  measured.set(key, entry);
  try {
    entry.edges = url && await measure(url);
  } catch (error) {
    entry.edges = null;
    // A request that failed or timed out says nothing about the file, so the verse is measured again the
    // next time it plays (M-14). A file that can't be decoded stays as it is.
    if (isRequestFailure(error) && measured.get(key) === entry) measured.delete(key);
  }
};

// The edges when they are known, else undefined or null: the hand-over decides frame by frame, and cannot
// wait for them.
export const edgesOf = (reciterId, ord) => measured.get(keyOf(reciterId, ord))?.edges;

// Whether a measurement describes the file the element is playing.
export const matchesDuration = (edges, seconds) =>
  !!edges && Number.isFinite(seconds) && Math.abs(edges.durMs - seconds * 1000) <= SAME_LENGTH_MS;
