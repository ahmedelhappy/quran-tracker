const { getMetadataForPages } = require('../utils/quranMetadataCache');

// For a page the metadata does not have: a database that was never seeded.
const UNKNOWN_PAGE = { juzNumber: 1, surahName: 'Unknown', surahNameArabic: '', firstVerseKey: null, lastVerseKey: null };

// What a card needs to name a page: its juz, its surahs and the verses it runs from and to.
const describe = (pageNumber, meta) => {
  const {
    juzNumber, surahName, surahNameArabic, firstVerseKey, lastVerseKey,
    surahs = [{ name: surahName, nameArabic: surahNameArabic }],
  } = { ...UNKNOWN_PAGE, ...meta };
  return { pageNumber, juzNumber, surahName, surahNameArabic, surahs, firstVerseKey, lastVerseKey };
};

// The verse range of an item that is only part of its page, so the app can show
// "first half (2:1–2:10)".
const segmentOf = ({ fromVerseKey, toVerseKey, half }) => ({ fromVerseKey, toVerseKey, half });

// Loads what is needed for these pages once, and returns the functions that build
// their cards.
const pageCards = async (pageNumbers) => {
  const meta = await getMetadataForPages(pageNumbers);
  return {
    // A new item: a whole page, or the part of one that the plan serves.
    newCard: (item) => ({
      ...describe(item.pageNumber, meta[item.pageNumber]),
      ...(item.fromVerseKey && { segment: segmentOf(item) }),
    }),
    reviewCard: (row) => ({
      ...describe(row.pageNumber, meta[row.pageNumber]),
      lastReviewedDate: row.lastReviewedDate,
      reviewCount: row.reviewCount || 0,
    }),
  };
};

module.exports = { pageCards, segmentOf };
