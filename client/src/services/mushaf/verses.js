// The verses of a mushaf page from the quran.com API, word by word: which glyph of the page's own font
// each word is, and which of the 15 printed lines it is on.
import { fetchJSON } from '../../utils/fetchWithTimeout';
import { LruCache } from '../../utils/lruCache';

const QURAN_API = 'https://api.quran.com/api/v4';

// `text_uthmani` is deliberately NOT asked for at the word level. The API has a boundary bug: with it,
// the page_number of a page's first or last verse comes back off by one (the adjacent page), which made
// those verses vanish from the page. The verse-level text is taken instead.
const WORD_FIELDS = 'code_v1,line_number,char_type_name,page_number';
// The printed margin: the Juz, Hizb and quarter a verse opens, and its sajda number, if any.
const VERSE_FIELDS = 'text_uthmani,juz_number,hizb_number,rub_el_hizb_number,sajdah_number';

// ── Printed-line corrections ─────────────────────────────────────────────────
// The API's per-word `line_number` matches the print everywhere we have checked but for a handful of
// words, where it puts a word one line EARLIER than the printed mushaf does.
//
// The tell is a line that stops fitting the measure. Every printed line is set to the same width, so the
// canvas is sized to the widest of them; a line that overflows has a word on it that the print does not
// put there. Page 443 line 12 came out 10.2% too wide (the only overflowing line in a 439-line sweep)
// because وَصَدَقَ was placed at its end. In the print, line 12 ends at ٱلرَّحْمَـٰنُ and line 13 opens with
// وَصَدَقَ ٱلْمُرْسَلُونَ (checked against a scan of the page). The same wrong number comes back for
// mushaf=1 and mushaf=2, so it is the dataset itself, not the layout we ask it for.
//
// "surah:ayah:wordPosition" → the printed line. A short list of individually verified corrections, never
// a guess: nothing here alters a glyph or a word, only which of the 15 lines it is drawn on.
const LINE_CORRECTIONS = new Map([
  ['36:52:11', 13], // وَصَدَقَ, page 443: the data ends line 12 with it, the print opens line 13
]);

// Identity is by verse, so the rest of the reader can go by it: `id` is the global ayah number (1..6236,
// what the audio CDN and the tafsir use) and `verseKey` "surah:ayah". Each word carries its verse's.
const verseFrom = (raw) => {
  const [surahNumber, ayahNumber] = raw.verse_key.split(':').map(Number);
  const verse = { verseKey: raw.verse_key, id: raw.id, surahNumber, ayahNumber };
  return {
    ...verse,
    textUthmani: raw.text_uthmani,
    juz: raw.juz_number,
    hizb: raw.hizb_number,
    rubElHizb: raw.rub_el_hizb_number, // the quarter, 1..240
    sajdah: raw.sajdah_number ?? null,
    words: raw.words.map((word) => ({
      ...verse,
      position: word.position,
      glyph: word.code_v1,
      lineNumber: LINE_CORRECTIONS.get(`${raw.verse_key}:${word.position}`) ?? word.line_number,
      page: word.page_number,
      charType: word.char_type_name, // 'word', or 'end' for the medallion with the verse's number
    })),
  };
};

const request = async (page) => {
  const url = `${QURAN_API}/verses/by_page/${page}?words=true&fields=${VERSE_FIELDS}&word_fields=${WORD_FIELDS}&per_page=50`;
  const verses = [];
  // No mushaf page has more than the 50 the API gives at a time, but a dense page must never be cut.
  for (let part = 1; part;) {
    const data = await fetchJSON(`${url}&page=${part}`);
    if (!Array.isArray(data?.verses)) throw new Error('Unexpected mushaf page payload');
    verses.push(...data.verses);
    part = data.pagination?.next_page;
  }
  return verses.map(verseFrom);
};

// Holds the PROMISE, so a prefetch and an arrival asking for the same page at once share one request; a
// failed one is dropped again so the next ask retries.
const cache = new LruCache(40);
export const fetchVerses = (page) => {
  const known = cache.get(page);
  if (known) return known;
  const job = request(page);
  cache.set(page, job);
  job.catch(() => { if (cache.get(page) === job) cache.delete(page); });
  return job;
};
