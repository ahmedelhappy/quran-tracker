const { test, before, after, beforeEach, describe } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const vm = require('vm');

const { connect, disconnect, clearDatabase, createUser, tokenFor } = require('./helpers');
const app = require('../app');
const User = require('../models/User');
const { EMAIL_PATTERN } = require('../utils/email');

// Runs the email pattern in a sandbox cut off after `ms`. A backtracking regex
// blocks the event loop, so neither a test timeout nor a timing assertion could
// ever fire: the run would just hang. The vm's timeout DOES interrupt it, so a
// regression fails here in a second instead.
//
// This cut-off is the ReDoS guard, not a wall-clock budget: a linear pattern
// needs well under 10 ms even on a 100k-character input, while the backtracking
// one this replaced needs seconds at 33 characters and centuries at 100k. That
// gap is orders of magnitude wide, so the verdict cannot depend on how busy the
// machine is — a tight millisecond budget (100 ms) did, and failed under the full
// suite's parallel load.
const boundedMatch = (input, ms = 1000) => {
  try {
    return vm.runInNewContext('pattern.test(input)', { pattern: EMAIL_PATTERN, input }, { timeout: ms });
  } catch (error) {
    if (error.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') {
      assert.fail(`the email pattern was still running after ${ms} ms on a ${input.length}-char input`);
    }
    throw error;
  }
};

describe('Auth API', () => {
  before(connect);
  after(disconnect);
  beforeEach(clearDatabase);

  test('registration rejects a too-short password with exactly 400', async () => {
    // Refused by the new-password policy before the model runs; console.error is
    // silenced in case a regression lets it fall through to the model's validator.
    const originalError = console.error;
    console.error = () => {};
    try {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ali', email: 'ali@example.com', password: '123' });

      // The password policy's own 400 — never a 500.
      assert.equal(res.status, 400);
      assert.equal(res.body.success, false);
      assert.ok(!res.body.data, 'no user/token should be returned for an invalid password');
    } finally {
      console.error = originalError;
    }
  });

  // M-02: the old pattern refused "+tags" and any TLD longer than three letters.
  test('registration accepts real-world addresses the old pattern refused', async () => {
    for (const email of ['first+tag@gmail.com', 'me@example.info', 'x@sub.example.co.uk', '  Mixed.Case@Example.COM ']) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ali', email, password: 'secret123' });
      assert.equal(res.status, 201, email);
      assert.equal(res.body.data.email, email.trim().toLowerCase(), 'stored trimmed and lower-cased');
    }
    // …and the normalised form is what login matches.
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'MIXED.case@example.com', password: 'secret123' });
    assert.equal(login.status, 200);
  });

  test('a sign-up that races past the email check is a 409 that keeps the email out of the log (H-05)', async () => {
    await User.init(); // the unique email index must exist for the race to collide
    await createUser({ email: 'race.7f3a@example.com' });
    // Both sign-ups passed the findOne check; the second meets the unique index.
    const originalFindOne = User.findOne;
    User.findOne = function raced(...args) {
      const query = originalFindOne.apply(this, args);
      query.exec = async () => null;
      return query;
    };
    const logged = [];
    const originalError = console.error;
    console.error = (...args) => logged.push(args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a) + String(a?.stack))).join(' '));
    let res;
    try {
      res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ali', email: 'race.7f3a@example.com', password: 'secret123' });
    } finally {
      User.findOne = originalFindOne;
      console.error = originalError;
    }
    assert.equal(res.status, 409);
    assert.equal(res.body.code, 'EMAIL_TAKEN');
    const log = logged.join('\n');
    assert.ok(log.includes('Register error:') && log.includes('11000'), log);
    assert.ok(!log.includes('7f3a'), log);
  });

  test('a missing field is 400 and a taken email is 409 — never 500', async () => {
    const originalError = console.error;
    console.error = () => {};
    try {
      const noName = await request(app)
        .post('/api/auth/register')
        .send({ email: 'noname@example.com', password: 'secret123' });
      assert.equal(noName.status, 400);
      assert.equal(noName.body.message, 'Please provide your name');
      assert.ok(!noName.body.error, 'no raw error text on a client error');

      // Neither missing nor over-long names are pre-checked by the controller,
      // so these two are the MODEL's ValidationError mapped to a 400.
      const longName = await request(app)
        .post('/api/auth/register')
        .send({ name: 'x'.repeat(60), email: 'longname@example.com', password: 'secret123' });
      assert.equal(longName.status, 400);
      assert.equal(longName.body.message, 'Name cannot exceed 50 characters');

      // Refused by the password policy, before the model.
      const noPassword = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ali', email: 'nopw@example.com' });
      assert.equal(noPassword.status, 400);

      const noEmail = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ali', password: 'secret123' });
      assert.equal(noEmail.status, 400);

      await createUser({ email: 'taken@example.com' });
      const taken = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ali', email: 'Taken@Example.com', password: 'secret123' });
      assert.equal(taken.status, 409);
      assert.equal(taken.body.success, false);
    } finally {
      console.error = originalError;
    }
  });

  test('registration succeeds with valid input and returns a JWT', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ali', email: 'ali@example.com', password: 'secret123' });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.email, 'ali@example.com');
    assert.ok(res.body.data.token, 'a JWT should be returned');
  });

  test('login returns a JWT for valid credentials', async () => {
    await createUser({ email: 'login@example.com', password: 'secret123' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'secret123' });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.token, 'a JWT should be returned on successful login');
  });

  test('login rejects a wrong password with 401', async () => {
    await createUser({ email: 'login@example.com', password: 'secret123' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'wrongpass' });

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
    assert.ok(!res.body.data);
  });

  test('a protected route returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');

    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  test('a protected route returns the current user with a valid token', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Ali', email: 'me@example.com', password: 'secret123' });
    const token = reg.body.data.token;

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.email, 'me@example.com');
  });

  test('a token issued before a password change is rejected afterwards', async () => {
    const user = await createUser({ email: 'rotate@example.com', password: 'secret123' });

    // A token that was minted a minute ago (its `iat` predates the change below).
    const oldToken = jwt.sign(
      { id: user._id, iat: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET,
    );

    // Before any change, the token is accepted.
    const before = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldToken}`);
    assert.equal(before.status, 200);

    // Change the password (still authenticating with the currently-valid token).
    const change = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${oldToken}`)
      .send({ currentPassword: 'secret123', newPassword: 'newpass123' });
    assert.equal(change.status, 200);

    // The same token is now rejected — the change invalidated every prior session.
    const after = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldToken}`);
    assert.equal(after.status, 401);

    // A freshly issued token (from logging in with the new password) still works.
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'rotate@example.com', password: 'newpass123' });
    assert.equal(login.status, 200);
    const fresh = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.data.token}`);
    assert.equal(fresh.status, 200);
  });

  // C-01: the old pattern backtracked exponentially — 'a'×32 + '!' held the event
  // loop for ~4.5 s and every two more characters quadrupled it.
  test('a malicious email is refused with 400 at once, not after a regex stall', { timeout: 10000 }, async () => {
    // Warm the app up so the timing below measures validation, not first-load.
    await request(app).get('/health');
    const payloads = [
      'a'.repeat(50) + '!',                          // the audit's ReDoS shape
      'a'.repeat(32) + '!',
      'a'.repeat(300) + '@example.com',              // over the 254 cap
      `${'a'.repeat(30)}@${'b.'.repeat(100)}c d`,    // under the cap, a space in the tail
      `${'a'.repeat(240)}@${'b'.repeat(12)}`,        // just under the cap, no dot after the @
    ];
    // The controller runs this same pattern: prove it safe on every payload in
    // the sandbox first, so a regression fails instead of freezing the app.
    for (const email of payloads) boundedMatch(email);
    for (const email of payloads) {
      const t0 = performance.now();
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Ali', email, password: 'secret123' });
      const ms = performance.now() - t0;
      assert.equal(res.status, 400, `${email.length}-char email`);
      assert.equal(res.body.success, false);
      // A backstop for a stall in the request path itself (the pattern is already
      // proven above). A refusal takes a few ms; the old stall took seconds, so a
      // full second tells them apart on any machine, however loaded.
      assert.ok(ms < 1000, `${email.length}-char email took ${ms.toFixed(0)} ms`);
    }
  });

  test('the model\'s email pattern stays linear even past the length cap', { timeout: 10000 }, async () => {
    // 100k characters through the raw pattern, and the model's own validation
    // (the backstop for any write path that skips the controller check). The
    // sandbox's cut-off is the whole timing check: at this length even a
    // quadratic pattern would need ~10^10 steps and trip it, so no wall-clock
    // budget is needed on top (see boundedMatch).
    assert.equal(boundedMatch('a'.repeat(100000) + '!'), false);
    assert.equal(boundedMatch(`a@${'b.'.repeat(50000)} `), false);
    assert.equal(boundedMatch('a'.repeat(5000) + '!'), false); // the address validated below
    // Proven bounded on this exact input just above, so running it outside the
    // sandbox cannot hang.
    const err = await new User({ name: 'X', email: 'a'.repeat(5000) + '!', password: 'secret123' })
      .validate().then(() => null, (e) => e);
    assert.ok(err && err.errors.email, 'the model rejects the address');
  });

  // M-04: the change used to revoke the very session that made it.
  test('a password change hands this session a fresh token; other sessions stay revoked', async () => {
    const user = await createUser({ email: 'keep@example.com', password: 'secret123' });
    const iat = Math.floor(Date.now() / 1000) - 60;
    // Two sessions minted a minute ago: this tab, and another device.
    const thisTab = jwt.sign({ id: user._id, iat }, process.env.JWT_SECRET);
    const otherDevice = jwt.sign({ id: user._id, iat: iat + 1 }, process.env.JWT_SECRET);

    const change = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${thisTab}`)
      .send({ currentPassword: 'secret123', newPassword: 'newpass123' });
    assert.equal(change.status, 200);
    const fresh = change.body.data?.token;
    assert.ok(fresh, 'the response carries a new token');

    // The new token works straight away…
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${fresh}`);
    assert.equal(me.status, 200);
    assert.equal(me.body.data.email, 'keep@example.com');

    // …while both tokens from before the change are refused.
    for (const old of [thisTab, otherDevice]) {
      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${old}`);
      assert.equal(res.status, 401);
    }
  });

  // H-06 harness finding: with whole-second `iat` and a stamp back-dated a
  // second, a session opened in the ~2 s before the change survived it.
  test('a session opened moments before a password change ends with it; the fresh token and later ones work', async () => {
    await createUser({ email: 'quick@example.com', password: 'secret123' });
    const signIn = async (password) => (await request(app).post('/api/auth/login').send({ email: 'quick@example.com', password })).body.data.token;
    const thisTab = await signIn('secret123');
    const otherDevice = await signIn('secret123'); // same second, other device
    const change = await request(app).put('/api/auth/password').set('Authorization', `Bearer ${thisTab}`)
      .send({ currentPassword: 'secret123', newPassword: 'newpass123' });
    assert.equal(change.status, 200);
    for (const [label, token, status] of [
      ['the other device', otherDevice, 401],
      ['this tab\'s old token', thisTab, 401],
      ['the fresh token', change.body.data.token, 200],
      ['a sign-in after the change', await signIn('newpass123'), 200],
    ]) {
      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      assert.equal(res.status, status, label);
    }
  });

  test('tokens without a millisecond time still follow the whole-second rule', async () => {
    const user = await createUser({ email: 'legacy@example.com', password: 'secret123' });
    const now = Math.floor(Date.now() / 1000);
    await User.updateOne({ _id: user._id }, { $set: { passwordChangedAt: new Date(now * 1000 + 500) } });
    const sameSecond = jwt.sign({ id: user._id, iat: now }, process.env.JWT_SECRET);
    const secondBefore = jwt.sign({ id: user._id, iat: now - 1 }, process.env.JWT_SECRET);
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${sameSecond}`)).status, 200);
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${secondBefore}`)).status, 401);
  });

  test('after a password change, a token with no issue time at all is refused', async () => {
    const user = await createUser({ email: 'notime@example.com', password: 'secret123' });
    const timeless = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { noTimestamp: true });
    assert.equal(jwt.decode(timeless).iat, undefined);
    // Before any change there is nothing to compare it with.
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${timeless}`)).status, 200);
    await User.updateOne({ _id: user._id }, { $set: { passwordChangedAt: new Date() } });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${timeless}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.code, 'SESSION_EXPIRED');
  });

  test('a refused password change issues no token', async () => {
    const user = await createUser({ email: 'wrong@example.com', password: 'secret123' });
    const res = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${tokenFor(user._id)}`)
      .send({ currentPassword: 'not-it-at-all', newPassword: 'newpass123' });
    assert.equal(res.status, 400);
    assert.ok(!res.body.data);
  });

  // M-03: the client keeps the session on anything but a 401, so a database
  // that cannot be reached must not be reported as "token invalid" — that 401
  // signed everyone out during an outage.
  test('a database failure behind a valid token is a 503, never a 401', async () => {
    const user = await createUser({ email: 'outage@example.com' });
    const token = tokenFor(user._id);
    const originalFindById = User.findById;
    const originalError = console.error;
    User.findById = () => { throw Object.assign(new Error('connection refused'), { name: 'MongoNetworkError' }); };
    console.error = () => {};
    try {
      const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
      assert.equal(res.status, 503);
      assert.equal(res.body.code, 'AUTH_UNAVAILABLE');
    } finally {
      User.findById = originalFindById;
      console.error = originalError;
    }
  });

  test('a forged, expired or not-yet-valid token is still a 401', async () => {
    const user = await createUser({ email: 'forged@example.com' });
    const tokens = [
      jwt.sign({ id: user._id }, 'some-other-secret'),
      jwt.sign({ id: user._id, exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET),
      jwt.sign({ id: user._id }, process.env.JWT_SECRET, { notBefore: 3600 }),
      'not-a-jwt-at-all',
    ];
    const originalError = console.error;
    console.error = () => {};
    try {
      for (const token of tokens) {
        const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
        assert.equal(res.status, 401, token);
      }
    } finally {
      console.error = originalError;
    }
  });

  test('login rejects a NoSQL-operator object as email with 400', async () => {
    await createUser({ email: 'inject@example.com', password: 'secret123' });

    // Without the type gate this { $gt: '' } would match an arbitrary user.
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.ok(!res.body.data);
  });
});
