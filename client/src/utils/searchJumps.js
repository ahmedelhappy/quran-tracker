// References and names typed into the search box that go straight somewhere: "2:255", "البقرة 255",
// "Al-Baqarah 255", a surah's name in Arabic or a common English spelling, "page 50" / "صفحة 50",
// "juz 30" / "جزء 30", "hizb 5" / "حزب 5" (pure functions).
import { HIZB_RANGES } from '../data/hizbRanges';
import { JUZ_RANGES } from '../data/juzRanges';
import { TOTAL_PAGES } from '../data/quran';
import { SURAH_PAGES } from '../data/surahPages';
import { arabicTokens, normalizeArabic } from './arabicText';
import { toWesternDigits } from './formatNumber';
import { ayahCount } from './verseIndex';

// ── Surah names ──────────────────────────────────────────────────────────────
// Latin: transliterations wander ("Baqarah", "baqara", "Al Baqara", "Yaseen",
// "Ya-Sin", "Taubah"), so names and queries are squashed to one rough spelling
// before comparing: accents, apostrophes and hyphens dropped, o→u, e→i, q→k,
// aw/ay before a consonant → au/ai, doubled letters single, and a final h dropped.
const LATIN_ARTICLE = /^(?:al|an|ar|as|ash|at|ath|ad|adh|az|aal|el)[\s'’ʿʾ`-]+/;
const latinBase = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const squash = (s) => s
  .replace(/[^a-z]/g, '')
  .replace(/ou|oo|o/g, 'u')
  .replace(/e/g, 'i')
  .replace(/q/g, 'k')
  .replace(/a([wy])(?=[^aeiou]|$)/g, (_, c) => (c === 'w' ? 'au' : 'ai'))
  .replace(/(.)\1+/g, '$1')
  .replace(/h$/, '');
// A name as typed → the keys it can match on: with and without its article.
const latinKeys = (s) => {
  const base = latinBase(s);
  const keys = new Set([squash(base)]);
  const bare = base.replace(LATIN_ARTICLE, '');
  if (bare !== base) keys.add(squash(bare));
  return [...keys].filter(Boolean);
};
const arabicKeys = (s) => {
  const flat = arabicTokens(s).join('');
  return flat.startsWith('ال') && flat.length > 3 ? [flat, flat.slice(2)] : [flat];
};

// Other names a surah is widely known by, beyond the one the app displays.
const ALIASES = {
  1: ['Fatihah', 'Al-Hamd', 'الحمد', 'أم الكتاب'],
  3: ['Al-Imran', 'Ali Imran', 'Imran'],
  9: ["Bara'ah", 'Baraah', 'براءة'],
  17: ['Bani Israil', 'بني إسرائيل'],
  19: ['Mariam'],
  20: ['Taha'],
  36: ['Yasin', 'Yaseen'],
  38: ['Saad'],
  40: ["Al-Mu'min", 'Mumin', 'المؤمن'],
  41: ['Ha Mim Sajdah', 'Hamim Sajdah', 'حم السجدة'],
  47: ['Al-Qital', 'القتال'],
  50: ['Qaaf'],
  55: ['Rahman', 'Rehman'],
  76: ['Ad-Dahr', 'Dahr', 'الدهر'],
  94: ['Al-Inshirah', 'Inshirah', 'Alam Nashrah', 'الانشراح'],
  111: ['Al-Lahab', 'Lahab', 'Tabbat', 'اللهب', 'تبت'],
  112: ['At-Tawhid', 'Tawhid', 'التوحيد'],
};

const keysOf = (names) => {
  const keys = new Set();
  for (const n of names) for (const k of (/[a-z]/i.test(n) ? latinKeys(n) : arabicKeys(n))) keys.add(k);
  return [...keys];
};
const SURAH_KEYS = SURAH_PAGES.map((s) => ({
  surah: s,
  keys: keysOf([s.name, s.arabic]),
  aliasKeys: keysOf(ALIASES[s.number] ?? []),
}));

// Surahs a name (no number) could mean: exact matches first, then — while it is
// still being typed — the names it begins (from 2 Arabic / 3 Latin letters).
// Aliases only ever match whole: as prefixes they would suggest Al-Masad (alias
// "اللهب") to anyone typing "الله".
export const matchSurahNames = (name, limit = 4) => {
  const latin = /[a-z]/i.test(name);
  const qs = latin ? latinKeys(name) : arabicKeys(name);
  if (!qs.length || !qs[0]) return [];
  const minPrefix = latin ? 3 : 2;
  const exact = [];
  const prefix = [];
  for (const { surah, keys, aliasKeys } of SURAH_KEYS) {
    if (keys.some((k) => qs.includes(k)) || aliasKeys.some((k) => qs.includes(k))) exact.push(surah);
    else if (keys.some((k) => qs.some((q) => q.length >= minPrefix && k.startsWith(q)))) prefix.push(surah);
  }
  return [...exact, ...prefix].slice(0, limit);
};

// ── Jumps ────────────────────────────────────────────────────────────────────
const PAGE_WORDS = new Set(['page', 'pg', 'p', 'صفحة', 'الصفحة', 'صفحه', 'ص']);
const JUZ_WORDS = new Set(['juz', "juz'", 'juzz', 'jiz', 'para', 'part', 'جزء', 'الجزء', 'جز']);
const HIZB_WORDS = new Set(['hizb', 'حزب', 'الحزب']);
// Words that only say what kind of thing follows: "surah", "verse", "آية".
const FILLER = new Set(['surah', 'surat', 'sura', 'suurah', 'chapter', 'ayah', 'aya', 'ayat', 'verse', 'v',
  'سورة', 'سوره', 'آية', 'اية', 'الآية', 'الاية', 'آيه', 'ايه']);

// What a number names after one of these words, and how many of them there are.
const NUMBERED = [
  { words: PAGE_WORDS, count: TOTAL_PAGES, jumpTo: (page) => ({ type: 'page', page }) },
  { words: JUZ_WORDS, count: JUZ_RANGES.length, jumpTo: (juz) => ({ type: 'juz', juz, page: JUZ_RANGES[juz - 1].start }) },
  { words: HIZB_WORDS, count: HIZB_RANGES.length, jumpTo: (hizb) => ({ type: 'hizb', hizb, page: HIZB_RANGES[hizb - 1].start }) },
];

const isNumber = (text) => /^\d{1,3}$/.test(text ?? '');
const isWithin = (n, count) => n >= 1 && n <= count;

const toVerse = (surahNumber, ayahNumber) =>
  (isWithin(surahNumber, SURAH_PAGES.length) && isWithin(ayahNumber, ayahCount(surahNumber))
    ? { type: 'verse', surahNumber, ayahNumber }
    : null);

// Each of these reads the query in one way, and answers the jumps it finds.

// 2:255, 2.255, 2/255, 2-255, "2 255"
const readReference = (query) => {
  const [, surah, ayah] = query.match(/^(\d{1,3})\s*(?:[:：.\\/-]\s*|\s)(\d{1,3})$/) ?? [];
  return [toVerse(Number(surah), Number(ayah))];
};

// "page 50", "صفحة 50", "p50", "juz30", "حزب 5"
const readNumbered = (query) => {
  const [, word, number] = query.match(/^([^\d\s]+)\s*(\d{1,3})$/) ?? [];
  const kind = word?.replace(/\.$/, '');
  return NUMBERED
    .filter(({ words, count }) => words.has(kind) && isWithin(Number(number), count))
    .map(({ jumpTo }) => jumpTo(Number(number)));
};

// A bare number: a page, and a surah by its number.
const readNumber = (query) => {
  if (!isNumber(query)) return [];
  const n = Number(query);
  return [
    isWithin(n, TOTAL_PAGES) && { type: 'page', page: n },
    isWithin(n, SURAH_PAGES.length) && { type: 'surah', surahNumber: n },
  ];
};

// A surah's name, with a verse's number after it or before it: "البقرة 255", "Al-Baqarah 255",
// "255 البقرة", "surah kahf", "سورة الكهف".
const readName = (query) => {
  const words = query.split(' ').filter((w) => !FILLER.has(w) && !FILLER.has(normalizeArabic(w)));
  let ayah = null;
  if (words.length > 1 && isNumber(words.at(-1))) ayah = words.pop();
  else if (words.length > 1 && isNumber(words[0])) ayah = words.shift();
  const name = words.join(' ');
  if (!name || /\d/.test(name)) return [];
  return matchSurahNames(name).map(({ number }) => (
    ayah == null ? { type: 'surah', surahNumber: number } : toVerse(number, Number(ayah))));
};

// Every place the query could be a reference to, most specific first. A jump is
// { type: 'verse', surahNumber, ayahNumber } | { type: 'surah', surahNumber }
// | { type: 'page', page } | { type: 'juz', juz, page } | { type: 'hizb', hizb, page }.
export const parseJumps = (raw) => {
  const query = toWesternDigits(String(raw ?? '')).trim().replace(/\s+/g, ' ').toLowerCase();
  if (!query) return [];
  const different = new Map();
  for (const jump of [readReference, readNumbered, readNumber, readName].flatMap((read) => read(query))) {
    if (jump) different.set(JSON.stringify(jump), jump);
  }
  return [...different.values()];
};
