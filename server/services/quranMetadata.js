// What is on each of the 604 pages, read from the database once and answered from memory
// after that: the table only ever changes by a reseed, which comes with a restart.

const QuranMetadata = require('../models/QuranMetadata');

let loaded = null; // a promise of the Map (page number → record), shared by everyone who asks

const readAll = async () => {
  const records = await QuranMetadata.find({}).lean();
  return new Map(records.map((record) => [record.pageNumber, record]));
};

const allPages = () => {
  loaded ??= readAll().catch((error) => {
    loaded = null; // a failure is not kept: the next call reads again
    throw error;
  });
  return loaded;
};

// { [pageNumber]: metadata } for these pages; one that the table does not have is left out.
const getMetadataForPages = async (pageNumbers) => {
  if (!pageNumbers.length) return {};
  const pages = await allPages();
  return Object.fromEntries(pageNumbers.filter((page) => pages.has(page)).map((page) => [page, pages.get(page)]));
};

// For the tests, which wipe and reseed the database between them.
const resetMetadataCache = () => { loaded = null; };

module.exports = { getMetadataForPages, resetMetadataCache };
