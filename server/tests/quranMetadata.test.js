const { test, beforeEach, afterEach, describe, mock } = require('node:test');
const assert = require('node:assert/strict');

const QuranMetadata = require('../models/QuranMetadata');
const { getMetadataForPages, resetMetadataCache } = require('../services/quranMetadata');

const RECORDS = [{ pageNumber: 1, juzNumber: 1 }, { pageNumber: 22, juzNumber: 2 }];

// The table read from the database: `reads` answers one reading each, in turn.
const answerWith = (...reads) => {
  const find = mock.method(QuranMetadata, 'find', () => ({ lean: () => reads.shift()() }));
  return () => find.mock.callCount();
};

describe('the page table', () => {
  beforeEach(resetMetadataCache);
  afterEach(() => {
    mock.restoreAll();
    resetMetadataCache();
  });

  test('is read once, also by two who ask at the same time', async () => {
    const readings = answerWith(async () => RECORDS);
    const [first, second] = await Promise.all([getMetadataForPages([1]), getMetadataForPages([22])]);
    assert.deepEqual(first, { 1: RECORDS[0] });
    assert.deepEqual(second, { 22: RECORDS[1] });
    await getMetadataForPages([1, 22]);
    assert.equal(readings(), 1);
  });

  test('leaves out a page it does not have, and is not read for no pages at all', async () => {
    const readings = answerWith(async () => RECORDS);
    assert.deepEqual(await getMetadataForPages([]), {});
    assert.equal(readings(), 0);
    assert.deepEqual(await getMetadataForPages([22, 604]), { 22: RECORDS[1] });
  });

  test('is read again after a reading that failed', async () => {
    const readings = answerWith(async () => { throw new Error('the database is away'); }, async () => RECORDS);
    await assert.rejects(getMetadataForPages([1]), /away/);
    assert.deepEqual(await getMetadataForPages([1]), { 1: RECORDS[0] });
    assert.equal(readings(), 2);
  });
});
