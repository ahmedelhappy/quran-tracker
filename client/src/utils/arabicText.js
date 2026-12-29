// Arabic as it is typed, as it is searched, and as a mushaf spells it (pure functions).
//
// Both the search index and the query go through the same `normalizeArabic`, so a query typed with
// full tashkeel or with none meets the text on the same letters. The index is in the plain
// (imla'i) spelling, though, and text pasted from a mushaf is Uthmani, which spells many words
// differently (ٱلْكِتَـٰبَ for الكتاب, يَـٰٓأَيُّهَا for يا أيها): such a query is read through
// `uthmaniQuerySlots` instead, which offers each word's plain spellings.

// ── Arabic normalisation ─────────────────────────────────────────────────────
// Removed outright (they never change which word it is):
//   U+064B–U+065F  tashkeel — fathatan … sukun, shadda, plus the combining hamza
//                  above/below and the other small vowel signs
//   U+0670         dagger (superscript) alef — "الرَّحْمَٰن" reads as typed "الرحمن"
//   U+0610–U+061A  Quranic honorific / small signs above letters
//   U+06D6–U+06ED  Quranic annotation marks: waqf signs (ۚ ۖ ۗ …), small high
//                  letters, ۞ (rub el-hizb), ۩ (sajda)
//   U+08D3–U+08FF  extended Arabic marks used by some Quran texts
//   U+0640         tatweel (ـ)
//   U+200B–U+200F, U+061C, U+FEFF  zero-width and direction marks
// Unified (the spelling varies, the word does not):
//   أ إ آ ٱ ٲ ٳ → ا   every alef carrying a hamza or a madda, and alef wasla
//   ؤ ئ ء → ء          the hamza, whatever seat it is written on: "مسؤول" and the
//                      Quran's "مَسْئُولًا" are one word spelled two ways
//   ى ی → ي            alef maqsura and the Persian yeh read as yeh
//   ة → ه              ta marbuta, as it is often typed at the end of a word
//   ک → ك, ە ۀ → ه     Persian / Kurdish keyboard forms
//   وٰ → ا             the Uthmani waw-with-dagger-alef, so "ٱلصَّلَوٰة" pasted from a
//                      mushaf meets the imla'i "الصلاة" (the index never contains وٰ)
// The hamza itself is never DROPPED: that would merge different words — "ماء"
// (water) would become "ما", one of the commonest words in the text. (A combining
// hamza that NFC cannot seat on a letter, as Uthmani writes it on a tatweel in
// مَسْـُٔولًا, is still stripped as a mark here; uthmaniQuerySlots turns it into ء.)
const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640\u200B-\u200F\u061C\uFEFF]/g;
const UTHMANI_WAW_ALEF = /\u0648[\u064B-\u0652\u0640]*\u0670/g;
const LETTER_MAP = {
  'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ٲ': 'ا', 'ٳ': 'ا',
  'ؤ': 'ء', 'ئ': 'ء',
  'ى': 'ي', 'ی': 'ي', 'ة': 'ه', 'ک': 'ك', 'ە': 'ه', 'ۀ': 'ه',
};
const MAPPED = new RegExp(`[${Object.keys(LETTER_MAP).join('')}]`, 'g');

// Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits → ASCII.
export const toLatinDigits = (s) =>
  s.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) & 0xf));

// NFC first, so a hamza or madda typed as a separate combining mark lands on its
// letter (ا + ٔ → أ, ي + ٔ → ئ) before the maps above see it.
export const normalizeArabic = (s) =>
  toLatinDigits(String(s ?? '').normalize('NFC'))
    .replace(UTHMANI_WAW_ALEF, 'ا')
    .replace(MARKS, '')
    .replace(MAPPED, (c) => LETTER_MAP[c]);

// Normalised search tokens: Arabic letters and digits; anything else separates words.
export const arabicTokens = (s) =>
  normalizeArabic(s).replace(/[^\u0621-\u064A0-9]+/g, ' ').trim().split(' ').filter(Boolean);

// ── Uthmani text pasted from a mushaf ────────────────────────────────────────
// The index is in the plain spelling, and Uthmani differs from it in ways no single
// normalisation can undo: the dagger alef stands for a written alef in كتاب
// (ٱلْكِتَـٰبَ) but for nothing in الرحمن (ٱلرَّحْمَـٰنِ); the small yeh is a real yeh in
// إبراهيم (إِبْرَٰهِـۧمَ) and an unwritten one in بِهِۦ. So a pasted word becomes a short
// list of the plain spellings it can stand for, and the search accepts any of them.
// Typed text never contains these signs, so it never comes this way and matches
// exactly what it matched before.
//
// The signs: the dagger alef, alef wasla, the Quranic marks, a hamza on a
// tatweel, and two hamza spellings the plain script never uses — ءَا / ءَأ for آ / أأ
// (ءَامَنُوا۟, ءَأَنتُمْ) and أ followed by a bare ء (أَءِذَا for أإذا).
const UTHMANI_SIGNS = /\u0671|[\u0670\u06D6-\u06ED\u08D3-\u08FF]|\u0640[\u064B-\u0652]*\u0654|\u0621\u064E[\u0622\u0623\u0627]|\u0623[\u064B-\u0652]*\u0621/;
export const looksUthmani = (s) => UTHMANI_SIGNS.test(String(s ?? '').normalize('NFC'));

// The hamza Uthmani seats on a tatweel (شَيْـًٔا, بِـَٔايَـٰتِ) is the plain ء.
const HAMZA_ON_TATWEEL = /\u0640[\u064B-\u0652]*\u0654|\u0654/g;
// Small letters written above or below a word: present in some plain spellings
// (يُحْيِۦ, ٱلْغَاوُۥنَ, نُـۨجِى) and absent in others (بِهِۦ, لَهُۥ).
const SMALL_LETTERS = { '\u06E5': 'و', '\u06E6': 'ي', '\u06E7': 'ي', '\u06E8': 'ن' };
const IS_MARK = /[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u08D3-\u08FF\u0640]/;
const MAX_SPELLINGS = 64; // per word; real words need far fewer

const DAGGER_ALEF = '\u0670';
const SMALL_SEEN = '\u06DC';
const SMALL_ZEROS = ['\u06DF', '\u06E0'];

const replaceLast = (s, from, to) => {
  const i = s.lastIndexOf(from);
  return i < 0 ? s : s.slice(0, i) + to + s.slice(i + from.length);
};

// The dagger alef: written as ا (كتاب), or not at all (الرحمن). After و or ى it can replace that
// letter (الصلاة, مولانا); after a word-initial ي or ه it closes the vocative / attention particle
// (يا قوم, ها أنتم, ويا قوم).
const daggerAlef = (letters) => {
  const last = letters.at(-1);
  const isInitial = letters.length === 1 || (letters.length === 2 && 'وف'.includes(letters[0]));
  return (soFar) => [
    soFar,
    `${soFar}ا`,
    ...(['و', 'ى', 'ي'].includes(last) ? [replaceLast(soFar, last, 'ا')] : []),
    ...(isInitial && ['ي', 'ه'].includes(last) ? [`${soFar}ا `] : []),
  ];
};

// What one character of the Uthmani spelling can be in the plain one: the ways to go on from a
// spelling `soFar`. `letters` are the word's letters before it, marks left out.
const waysOn = (char, letters) => {
  const last = letters.at(-1);
  if (char === DAGGER_ALEF) return daggerAlef(letters);
  if (SMALL_LETTERS[char]) return (soFar) => [soFar, soFar + SMALL_LETTERS[char]];
  if (char === SMALL_SEEN && last === 'ص') return (soFar) => [soFar, replaceLast(soFar, 'ص', 'س')]; // بَصْۜطَةً is بسطة
  // The small zero marks a letter that is written but not read: the plain spelling sometimes keeps
  // it (تَجِدُوا۟, أُو۟لُوا۟ → أولو) and sometimes not (يَتْلُوا۟ → يتلو, سَأُو۟رِيكُمْ → سأريكم).
  if (SMALL_ZEROS.includes(char) && last) return (soFar) => [soFar, replaceLast(soFar, last, '')];
  // Uthmani writes a bare ء where the plain spelling seats it on an alef: أَرَءَيْتُمْ is أرأيتم,
  // أَءِذَا is أإذا, يَسْـَٔلُونَكَ is يسألونك.
  if (char === 'ء') return (soFar) => [soFar + char, `${soFar}ا`];
  return (soFar) => [soFar + char];
};

const isLetter = (char) => char !== DAGGER_ALEF && !IS_MARK.test(char);

// A spelling as tokens, with what it also stands for: one lam for two (ٱلَّيْلِ is الليل), and ءَا
// for the plain آ (ءَامَنُوا۟ is آمنوا, ٱلْقُرْءَانُ is القرآن).
const tokensOf = (spelling) =>
  [spelling, spelling.replace(/(\u0671|\u0627)\u0644([\u064B-\u0650\u0652]*\u0651)/, '$1\u0644\u0644$2')].flatMap((s) => {
    const tokens = arabicTokens(s);
    return tokens.some((t) => t.includes('ءا')) ? [tokens, tokens.map((t) => t.replaceAll('ءا', 'ا'))] : [tokens];
  });

// One pasted word → its possible plain spellings, each as normalised tokens (a
// spelling can be two tokens: the vocative يَـٰٓأَيُّهَا is the index's "يا أيها").
export const uthmaniWordSpellings = (word) => {
  let spellings = [''];
  const letters = [];
  for (const char of String(word ?? '').normalize('NFC').replace(HAMZA_ON_TATWEEL, 'ء')) {
    spellings = spellings.flatMap(waysOn(char, letters)).slice(0, MAX_SPELLINGS);
    if (isLetter(char)) letters.push(char);
  }
  const different = new Map();
  for (const tokens of spellings.flatMap(tokensOf)) {
    // A verse number pasted along with the text is not a word of it.
    const words = tokens.filter((t) => !/^[0-9]+$/.test(t));
    if (words.length) different.set(words.join(' '), words);
  }
  return [...different.values()].slice(0, MAX_SPELLINGS);
};

// A pasted query → one slot per word, each the list of spellings it may match; or
// null when the query is not Uthmani text and goes through arabicTokens as typed.
export const uthmaniQuerySlots = (query) => {
  if (!looksUthmani(query)) return null;
  return String(query).split(/\s+/).map(uthmaniWordSpellings).filter((slot) => slot.length);
};
