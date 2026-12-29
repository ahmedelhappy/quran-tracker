const QuranMetadata = require('../models/QuranMetadata');
const quranStructure = require('./data/quranStructure.json');
const { runDirectly, targetCommand, withDatabase } = require('../scripts/lib/target');
const { TOTAL_PAGES } = require('../utils/pageNumbers');

// Build the 604 QuranMetadata documents straight from the committed structure
// file (seed/data/quranStructure.json), which is generated once from the
// quran.com API by seed/fetchQuranStructure.js. No guessing, no runtime API calls.
//
// Throws unless it built exactly 604 pages, so every caller — this seed, the
// end-to-end API, tests — fails on a truncated or damaged structure file
// instead of loading part of the mushaf and failing later as missing pages.
function buildQuranPages(structure = quranStructure) {
  if (!Array.isArray(structure)) throw new Error('The Quran structure file is not a list of pages');
  const pages = structure.map((page) => ({
    pageNumber: page.pageNumber,
    juzNumber: page.juzNumber,
    hizbNumber: page.hizbNumber,
    surahName: page.surahs[0]?.name ?? 'Unknown',
    surahNameArabic: page.surahs[0]?.nameArabic ?? '',
    surahs: page.surahs.map((s) => ({ number: s.number, name: s.name, nameArabic: s.nameArabic })),
    firstVerseKey: page.firstVerseKey,
    lastVerseKey: page.lastVerseKey,
    verseKeys: page.verseKeys,
    rubBoundaries: page.rubBoundaries,
  }));
  if (pages.length !== TOTAL_PAGES) throw new Error(`Expected ${TOTAL_PAGES} pages, built ${pages.length}`);
  return pages;
}

// Seed — always replaces existing data. The target must be named on the command
// line (see scripts/lib/target.js): this deletes the whole collection, and the
// MONGODB_URI in a local .env points at production (L-13).
//
//   node seed/quranData.js --uri <mongodb-uri>
async function seedQuranData(uri, log = console.log) {
  // Build (and sanity-check) the pages before touching the database, so a bad
  // structure file can never leave the collection empty.
  const pages = buildQuranPages();

  await withDatabase(uri, async () => {
    log('Connected to MongoDB');

    await QuranMetadata.deleteMany({});
    log('Cleared existing QuranMetadata');

    await QuranMetadata.insertMany(pages);
    const multiSurahCount = pages.filter((page) => page.surahs.length > 1).length;
    log(`Seeded ${pages.length} pages, ${multiSurahCount} have multiple surahs`);
  });
}

const main = targetCommand({
  usage: 'Usage: node seed/quranData.js --uri <mongodb-uri>',
  work: ({ uri }, log) => seedQuranData(uri, log),
});

runDirectly(module, 'Seeding the Quran data', main);

module.exports = { buildQuranPages, seedQuranData, main };
