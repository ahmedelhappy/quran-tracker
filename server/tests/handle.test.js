// The wrapper every route handler runs in: what a thrown error turns into.
const { test, describe, mock, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const { handle } = require('../middleware/handle');
const { HttpError, conflict } = require('../utils/httpError');

const run = async (handler) => {
  const logged = [];
  mock.method(console, 'error', (...args) => logged.push(args));
  const answer = {};
  const res = { status(code) { answer.status = code; return this; }, json(body) { answer.body = body; return this; } };
  await handle('Save', 'Error saving', handler)({}, res);
  return { ...answer, logged };
};

describe('handle', () => {
  afterEach(() => mock.restoreAll());

  test('a refusal is answered as it says, with its extra fields, and leaves no log', async () => {
    const { status, body, logged } = await run(() => { throw conflict('Already there', 'TAKEN', { data: { id: 1 } }); });
    assert.equal(status, 409);
    assert.deepEqual(body, { success: false, code: 'TAKEN', message: 'Already there', data: { id: 1 } });
    assert.deepEqual(logged, []);
  });

  test('a refusal caused by a fault of ours logs the cause and does not send it', async () => {
    const cause = new Error('disk full at /var/db');
    const { status, body, logged } = await run(async () => { throw new HttpError(500, 'Partly saved', { code: 'PARTIAL', cause }); });
    assert.equal(status, 500);
    assert.ok(!JSON.stringify(body).includes('disk full'));
    assert.deepEqual(logged, [['Save error:', cause]]);
  });

  test('anything else is logged and answered with the handler\'s own sentence', async () => {
    const error = new TypeError('x is undefined');
    const { status, body, logged } = await run(async () => { throw error; });
    assert.equal(status, 500);
    assert.equal(body.message, 'Error saving');
    assert.deepEqual(logged, [['Save error:', error]]);
  });
});
