const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');

const { addDays, dayOf, isOnDay, startOfYesterday } = require('../utils/dates');

describe('Days are UTC days', () => {
  test('dayOf, isOnDay and addDays', () => {
    assert.equal(dayOf('2026-12-29T23:59:59.999Z'), '2026-12-29');
    assert.equal(isOnDay(new Date('2026-12-29T00:00:00Z'), '2026-12-29'), true);
    assert.equal(isOnDay(null, '1970-01-01'), false, 'no date falls on no day');
    assert.equal(addDays(new Date('2026-12-31T10:00:00Z'), 1).toISOString(), '2027-01-01T10:00:00.000Z');
  });

  test('yesterday starts at 00:00 UTC whatever the server\'s time zone, on a clock change too', () => {
    assert.equal(startOfYesterday(new Date('2026-04-24T21:04:19Z')).toISOString(), '2026-04-23T00:00:00.000Z');
    // Egypt's summer time began that day. Written with local dates, this gave 01:00.
    const script = `console.log(require('./utils/dates').startOfYesterday(new Date('2026-04-24T21:04:19Z')).toISOString())`;
    const { stdout } = spawnSync(process.execPath, ['-e', script], {
      cwd: `${__dirname}/..`, env: { ...process.env, TZ: 'Africa/Cairo' }, encoding: 'utf8',
    });
    assert.equal(stdout.trim(), '2026-04-23T00:00:00.000Z');
  });
});
