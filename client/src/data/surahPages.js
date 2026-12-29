import { PAGE_FIRST_AYAH } from './pageAyahStarts';

// ayahs = the surah's total verse count, derived from server/seed/data/quranStructure.json
// (max ayah number seen across every page's verseKeys for that surah number) —
// not hand-typed, so it always matches the mushaf structure data the backend serves.
const _raw = [
  { number: 1,   name: "Al-Fatiha",        arabic: "الفاتحة",          startPage: 1,   ayahs: 7 },
  { number: 2,   name: "Al-Baqarah",       arabic: "البقرة",           startPage: 2,   ayahs: 286 },
  { number: 3,   name: "Aal-Imran",        arabic: "آل عمران",         startPage: 50,  ayahs: 200 },
  { number: 4,   name: "An-Nisa",          arabic: "النساء",           startPage: 77,  ayahs: 176 },
  { number: 5,   name: "Al-Ma'idah",       arabic: "المائدة",          startPage: 106, ayahs: 120 },
  { number: 6,   name: "Al-An'am",         arabic: "الأنعام",          startPage: 128, ayahs: 165 },
  { number: 7,   name: "Al-A'raf",         arabic: "الأعراف",          startPage: 151, ayahs: 206 },
  { number: 8,   name: "Al-Anfal",         arabic: "الأنفال",          startPage: 177, ayahs: 75 },
  { number: 9,   name: "At-Tawbah",        arabic: "التوبة",           startPage: 187, ayahs: 129 },
  { number: 10,  name: "Yunus",            arabic: "يونس",             startPage: 208, ayahs: 109 },
  { number: 11,  name: "Hud",              arabic: "هود",              startPage: 221, ayahs: 123 },
  { number: 12,  name: "Yusuf",            arabic: "يوسف",             startPage: 235, ayahs: 111 },
  { number: 13,  name: "Ar-Ra'd",          arabic: "الرعد",            startPage: 249, ayahs: 43 },
  { number: 14,  name: "Ibrahim",          arabic: "إبراهيم",          startPage: 255, ayahs: 52 },
  { number: 15,  name: "Al-Hijr",          arabic: "الحجر",            startPage: 262, ayahs: 99 },
  { number: 16,  name: "An-Nahl",          arabic: "النحل",            startPage: 267, ayahs: 128 },
  { number: 17,  name: "Al-Isra",          arabic: "الإسراء",          startPage: 282, ayahs: 111 },
  { number: 18,  name: "Al-Kahf",          arabic: "الكهف",            startPage: 293, ayahs: 110 },
  { number: 19,  name: "Maryam",           arabic: "مريم",             startPage: 305, ayahs: 98 },
  { number: 20,  name: "Ta-Ha",            arabic: "طه",               startPage: 312, ayahs: 135 },
  { number: 21,  name: "Al-Anbiya",        arabic: "الأنبياء",         startPage: 322, ayahs: 112 },
  { number: 22,  name: "Al-Hajj",          arabic: "الحج",             startPage: 332, ayahs: 78 },
  { number: 23,  name: "Al-Mu'minun",      arabic: "المؤمنون",         startPage: 342, ayahs: 118 },
  { number: 24,  name: "An-Nur",           arabic: "النور",            startPage: 350, ayahs: 64 },
  { number: 25,  name: "Al-Furqan",        arabic: "الفرقان",          startPage: 359, ayahs: 77 },
  { number: 26,  name: "Ash-Shu'ara",      arabic: "الشعراء",          startPage: 367, ayahs: 227 },
  { number: 27,  name: "An-Naml",          arabic: "النمل",            startPage: 377, ayahs: 93 },
  { number: 28,  name: "Al-Qasas",         arabic: "القصص",            startPage: 385, ayahs: 88 },
  { number: 29,  name: "Al-Ankabut",       arabic: "العنكبوت",         startPage: 396, ayahs: 69 },
  { number: 30,  name: "Ar-Rum",           arabic: "الروم",            startPage: 404, ayahs: 60 },
  { number: 31,  name: "Luqman",           arabic: "لقمان",            startPage: 411, ayahs: 34 },
  { number: 32,  name: "As-Sajdah",        arabic: "السجدة",           startPage: 415, ayahs: 30 },
  { number: 33,  name: "Al-Ahzab",         arabic: "الأحزاب",          startPage: 418, ayahs: 73 },
  { number: 34,  name: "Saba",             arabic: "سبأ",              startPage: 428, ayahs: 54 },
  { number: 35,  name: "Fatir",            arabic: "فاطر",             startPage: 434, ayahs: 45 },
  { number: 36,  name: "Ya-Sin",           arabic: "يس",               startPage: 440, ayahs: 83 },
  { number: 37,  name: "As-Saffat",        arabic: "الصافات",          startPage: 446, ayahs: 182 },
  { number: 38,  name: "Sad",              arabic: "ص",                startPage: 453, ayahs: 88 },
  { number: 39,  name: "Az-Zumar",         arabic: "الزمر",            startPage: 458, ayahs: 75 },
  { number: 40,  name: "Ghafir",           arabic: "غافر",             startPage: 467, ayahs: 85 },
  { number: 41,  name: "Fussilat",         arabic: "فصلت",             startPage: 477, ayahs: 54 },
  { number: 42,  name: "Ash-Shura",        arabic: "الشورى",           startPage: 483, ayahs: 53 },
  { number: 43,  name: "Az-Zukhruf",       arabic: "الزخرف",           startPage: 489, ayahs: 89 },
  { number: 44,  name: "Ad-Dukhan",        arabic: "الدخان",           startPage: 496, ayahs: 59 },
  { number: 45,  name: "Al-Jathiyah",      arabic: "الجاثية",          startPage: 499, ayahs: 37 },
  { number: 46,  name: "Al-Ahqaf",         arabic: "الأحقاف",          startPage: 502, ayahs: 35 },
  { number: 47,  name: "Muhammad",         arabic: "محمد",             startPage: 507, ayahs: 38 },
  { number: 48,  name: "Al-Fath",          arabic: "الفتح",            startPage: 511, ayahs: 29 },
  { number: 49,  name: "Al-Hujurat",       arabic: "الحجرات",          startPage: 515, ayahs: 18 },
  { number: 50,  name: "Qaf",              arabic: "ق",                startPage: 518, ayahs: 45 },
  { number: 51,  name: "Adh-Dhariyat",     arabic: "الذاريات",         startPage: 520, ayahs: 60 },
  { number: 52,  name: "At-Tur",           arabic: "الطور",            startPage: 523, ayahs: 49 },
  { number: 53,  name: "An-Najm",          arabic: "النجم",            startPage: 526, ayahs: 62 },
  { number: 54,  name: "Al-Qamar",         arabic: "القمر",            startPage: 528, ayahs: 55 },
  { number: 55,  name: "Ar-Rahman",        arabic: "الرحمن",           startPage: 531, ayahs: 78 },
  { number: 56,  name: "Al-Waqi'ah",       arabic: "الواقعة",          startPage: 534, ayahs: 96 },
  { number: 57,  name: "Al-Hadid",         arabic: "الحديد",           startPage: 537, ayahs: 29 },
  { number: 58,  name: "Al-Mujadila",      arabic: "المجادلة",         startPage: 542, ayahs: 22 },
  { number: 59,  name: "Al-Hashr",         arabic: "الحشر",            startPage: 545, ayahs: 24 },
  { number: 60,  name: "Al-Mumtahanah",    arabic: "الممتحنة",         startPage: 549, ayahs: 13 },
  { number: 61,  name: "As-Saff",          arabic: "الصف",             startPage: 551, ayahs: 14 },
  { number: 62,  name: "Al-Jumu'ah",       arabic: "الجمعة",           startPage: 553, ayahs: 11 },
  { number: 63,  name: "Al-Munafiqun",     arabic: "المنافقون",        startPage: 554, ayahs: 11 },
  { number: 64,  name: "At-Taghabun",      arabic: "التغابن",          startPage: 556, ayahs: 18 },
  { number: 65,  name: "At-Talaq",         arabic: "الطلاق",           startPage: 558, ayahs: 12 },
  { number: 66,  name: "At-Tahrim",        arabic: "التحريم",          startPage: 560, ayahs: 12 },
  { number: 67,  name: "Al-Mulk",          arabic: "الملك",            startPage: 562, ayahs: 30 },
  { number: 68,  name: "Al-Qalam",         arabic: "القلم",            startPage: 564, ayahs: 52 },
  { number: 69,  name: "Al-Haqqah",        arabic: "الحاقة",           startPage: 566, ayahs: 52 },
  { number: 70,  name: "Al-Ma'arij",       arabic: "المعارج",          startPage: 568, ayahs: 44 },
  { number: 71,  name: "Nuh",              arabic: "نوح",              startPage: 570, ayahs: 28 },
  { number: 72,  name: "Al-Jinn",          arabic: "الجن",             startPage: 572, ayahs: 28 },
  { number: 73,  name: "Al-Muzzammil",     arabic: "المزمل",           startPage: 574, ayahs: 20 },
  { number: 74,  name: "Al-Muddaththir",   arabic: "المدثر",           startPage: 575, ayahs: 56 },
  { number: 75,  name: "Al-Qiyamah",       arabic: "القيامة",          startPage: 577, ayahs: 40 },
  { number: 76,  name: "Al-Insan",         arabic: "الإنسان",          startPage: 578, ayahs: 31 },
  { number: 77,  name: "Al-Mursalat",      arabic: "المرسلات",         startPage: 580, ayahs: 50 },
  { number: 78,  name: "An-Naba",          arabic: "النبأ",            startPage: 582, ayahs: 40 },
  { number: 79,  name: "An-Nazi'at",       arabic: "النازعات",         startPage: 583, ayahs: 46 },
  { number: 80,  name: "Abasa",            arabic: "عبس",              startPage: 585, ayahs: 42 },
  { number: 81,  name: "At-Takwir",        arabic: "التكوير",          startPage: 586, ayahs: 29 },
  { number: 82,  name: "Al-Infitar",       arabic: "الانفطار",         startPage: 587, ayahs: 19 },
  { number: 83,  name: "Al-Mutaffifin",    arabic: "المطففين",         startPage: 587, ayahs: 36 },
  { number: 84,  name: "Al-Inshiqaq",      arabic: "الانشقاق",         startPage: 589, ayahs: 25 },
  { number: 85,  name: "Al-Buruj",         arabic: "البروج",           startPage: 590, ayahs: 22 },
  { number: 86,  name: "At-Tariq",         arabic: "الطارق",           startPage: 591, ayahs: 17 },
  { number: 87,  name: "Al-A'la",          arabic: "الأعلى",           startPage: 591, ayahs: 19 },
  { number: 88,  name: "Al-Ghashiyah",     arabic: "الغاشية",          startPage: 592, ayahs: 26 },
  { number: 89,  name: "Al-Fajr",          arabic: "الفجر",            startPage: 593, ayahs: 30 },
  { number: 90,  name: "Al-Balad",         arabic: "البلد",            startPage: 594, ayahs: 20 },
  { number: 91,  name: "Ash-Shams",        arabic: "الشمس",            startPage: 595, ayahs: 15 },
  { number: 92,  name: "Al-Layl",          arabic: "الليل",            startPage: 595, ayahs: 21 },
  { number: 93,  name: "Ad-Duha",          arabic: "الضحى",            startPage: 596, ayahs: 11 },
  { number: 94,  name: "Ash-Sharh",        arabic: "الشرح",            startPage: 596, ayahs: 8 },
  { number: 95,  name: "At-Tin",           arabic: "التين",            startPage: 597, ayahs: 8 },
  { number: 96,  name: "Al-Alaq",          arabic: "العلق",            startPage: 597, ayahs: 19 },
  { number: 97,  name: "Al-Qadr",          arabic: "القدر",            startPage: 598, ayahs: 5 },
  { number: 98,  name: "Al-Bayyinah",      arabic: "البينة",           startPage: 598, ayahs: 8 },
  { number: 99,  name: "Az-Zalzalah",      arabic: "الزلزلة",          startPage: 599, ayahs: 8 },
  { number: 100, name: "Al-Adiyat",        arabic: "العاديات",         startPage: 599, ayahs: 11 },
  { number: 101, name: "Al-Qari'ah",       arabic: "القارعة",          startPage: 600, ayahs: 11 },
  { number: 102, name: "At-Takathur",      arabic: "التكاثر",          startPage: 600, ayahs: 8 },
  { number: 103, name: "Al-Asr",           arabic: "العصر",            startPage: 601, ayahs: 3 },
  { number: 104, name: "Al-Humazah",       arabic: "الهمزة",           startPage: 601, ayahs: 9 },
  { number: 105, name: "Al-Fil",           arabic: "الفيل",            startPage: 601, ayahs: 5 },
  { number: 106, name: "Quraysh",          arabic: "قريش",             startPage: 602, ayahs: 4 },
  { number: 107, name: "Al-Ma'un",         arabic: "الماعون",          startPage: 602, ayahs: 7 },
  { number: 108, name: "Al-Kawthar",       arabic: "الكوثر",           startPage: 602, ayahs: 3 },
  { number: 109, name: "Al-Kafirun",       arabic: "الكافرون",         startPage: 603, ayahs: 6 },
  { number: 110, name: "An-Nasr",          arabic: "النصر",            startPage: 603, ayahs: 3 },
  { number: 111, name: "Al-Masad",         arabic: "المسد",            startPage: 603, ayahs: 5 },
  { number: 112, name: "Al-Ikhlas",        arabic: "الإخلاص",          startPage: 604, ayahs: 4 },
  { number: 113, name: "Al-Falaq",         arabic: "الفلق",            startPage: 604, ayahs: 5 },
  { number: 114, name: "An-Nas",           arabic: "الناس",            startPage: 604, ayahs: 6 },
];

// `end` is the page the surah's LAST verse is on. It used to be "the page before
// the next surah starts", which is one page short whenever the two share a page
// — 46 surahs, An-Nisa among them (it ends on 106, where Al-Ma'idah begins). So
// `start..end` spans every page holding any of the surah's verses, and the first
// and last of those pages may hold a neighbour's verses too: select a surah by its
// verse span (unitRanges.surahOrdRange), not by these pages. Derived from the
// verse counts and PAGE_FIRST_AYAH rather than typed, and checked against the
// structure data by surahPages.test.js.
let firstOrd = 1; // global ayah number of the surah's first verse
let page = 1;     // walks forward: surahs are in mushaf order
export const SURAH_PAGES = _raw.map((s) => {
  const lastOrd = firstOrd + s.ayahs - 1;
  while (page < PAGE_FIRST_AYAH.length && PAGE_FIRST_AYAH[page] <= lastOrd) page++;
  firstOrd = lastOrd + 1;
  return {
    number: s.number,
    name: s.name,
    arabic: s.arabic,
    start: s.startPage,
    end: page,
    ayahs: s.ayahs,
  };
});

export const SURAH_BY_NUMBER = Object.fromEntries(SURAH_PAGES.map((s) => [s.number, s]));

export const surahName = (number, isArabic) => SURAH_BY_NUMBER[number]?.[isArabic ? 'arabic' : 'name'] ?? '';
