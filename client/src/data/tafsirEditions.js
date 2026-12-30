// The books of tafsir, and where each one's text comes from (services/tafsir.js asks for it).
//
//   source   'page'  api.alquran.cloud, one request for a mushaf page, a text per verse in it (`edition`)
//            'verse' the spa5k tafsir CDN, one request per verse (`slug`)
//            'hefz'  newapi.hefzmoyaser.net, one request per verse (`bookId`); `slug` is spa5k's copy, for
//                    when it fails, so that a reader never gets an empty panel
//   kind     'irab' marks the one that is a grammatical analysis rather than a commentary: it shares the
//            picker, but its panel has another title
//
// Each was checked against 48 verses spread over the whole mushaf (the first and last pages, the short
// surahs, the very long 2:282): all answered 200 with real content, as plain text with line breaks. أيسر
// التفاسير and the إعراب are ONLY on the spa5k CDN; neither alquran.cloud nor api.quran.com has them.
//
// A source was chosen by measurement, not preference: for every edition, runs of neighbouring verses were
// fetched and the texts compared (36:40–47, 18:60–65, 2:1–7, 7:1–8, 55:1–10: 39 verses).
//   aysar       9 of 39 distinct on spa5k, 39 of 39 on hefz at the same length: SWITCHED
//   ibnkathir   15 of 39 on spa5k, 38 of 39 on hefz but at some 60% of the length (an abridged recension):
//               kept, since grouped and complete beats a text per verse that is cut
//   tabari      26 of 39 on spa5k, 39 of 39 on hefz but cut at exactly 32,767 characters, in the middle of
//               a word, on 2:255 and 2:282: kept
//   baghawi, qurtubi   grouped, and hefz doesn't have them: kept
//   the others  a text per verse already
// Where the texts are grouped, the panel says which verses one covers (findTafsirRun).
export const TAFSIR_EDITIONS = [
  { id: 'muyassar',  source: 'page',  edition: 'ar.muyassar',             nameEn: 'Tafsir Al-Muyassar', nameAr: 'التفسير الميسّر' },
  { id: 'aysar',     source: 'hefz',  bookId: 11, slug: 'abu-bakr-jabir-al-jazairi', nameEn: 'Aysar at-Tafasir (al-Jazairi)', nameAr: 'أيسر التفاسير' },
  { id: 'ibnkathir', source: 'verse', slug: 'ar-tafsir-ibn-kathir',       nameEn: 'Tafsir Ibn Kathir', nameAr: 'تفسير ابن كثير' },
  { id: 'saadi',     source: 'verse', slug: 'ar-tafseer-al-saddi',        nameEn: "Tafsir As-Sa'di", nameAr: 'تفسير السعدي' },
  { id: 'jalalayn',  source: 'page',  edition: 'ar.jalalayn',             nameEn: 'Tafsir Al-Jalalayn', nameAr: 'تفسير الجلالين' },
  { id: 'baghawi',   source: 'verse', slug: 'ar-tafsir-al-baghawi',       nameEn: 'Tafsir Al-Baghawi', nameAr: 'تفسير البغوي' },
  { id: 'qurtubi',   source: 'verse', slug: 'ar-tafseer-al-qurtubi',      nameEn: 'Tafsir Al-Qurtubi', nameAr: 'تفسير القرطبي' },
  { id: 'tabari',    source: 'verse', slug: 'ar-tafsir-al-tabari',        nameEn: 'Tafsir At-Tabari', nameAr: 'تفسير الطبري' },
  { id: 'irab',      source: 'verse', slug: 'al-i-rab-al-muyassar',       nameEn: 'Al-I‘rab Al-Muyassar (grammar)', nameAr: 'الإعراب الميسّر', kind: 'irab' },
];

const BY_ID = new Map(TAFSIR_EDITIONS.map((edition) => [edition.id, edition]));

// A saved id this list doesn't know gives the first edition.
export const getEdition = (id) => BY_ID.get(id) ?? TAFSIR_EDITIONS[0];
