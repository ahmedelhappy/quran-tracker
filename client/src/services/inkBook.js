import { mergeInk, sameInk } from '../utils/ink';

const SAVE_AFTER_MS = 1500; // after the last stroke
const RETRY_FIRST_MS = 2000;
const RETRY_LAST_MS = 30000;
const MERGE_TRIES = 3;

const isChangedElsewhere = (error) =>
  error.response?.status === 409 && error.response.data?.code === 'DRAWING_CHANGED';
// No answer or a server error may pass. A 4xx (the drawing too large, say) fails the same way
// until the reader changes it, and their next stroke saves again.
const mayPass = (error) => !error.response || error.response.status >= 500;

// The ink being drawn: a working copy of each page on screen, saved to the account as it changes.
//
// A save replaces the page's whole drawing on the server, so it names the one its strokes started
// from, the `base`. If the page has changed since (another device drew, or this tab's view was
// old) the server refuses, with the drawing it holds now, and the save is MERGED onto that instead
// of erasing it: see utils/ink.js.
//
// The ink belongs to the account it was drawn under, so a page keeps the session token it was
// loaded with. When another tab signs in as someone else, this one takes on their token and the
// reader goes away; its last save used to land in the other account (M-08).
//
//   api   { saveDrawing(data, token), saveDrawingsOnUnload([{ data, token }]) }
//   on    changed(strokesByPage)   landed(page): one page's save is in, any older read is stale
//         saved(pages)   merged(pages)   failed(error): once in a run of failures
export class InkBook {
  #api;
  #on;
  #strokes = {};         // page → strokes; always a new object, so it can be a React state
  #base = {};            // page → { at, strokes, token }: the stored drawing they started from
  #sent = {};            // page → the strokes its last request held
  #dirty = new Set();    // pages with strokes no request has taken yet
  #saving = new Map();   // page → its save in flight, and any queued behind it
  #timer = null;
  #retryMs = 0;
  #failing = false;

  constructor(api, on) {
    this.#api = api;
    this.#on = on;
  }

  strokesOf(page) { return this.#strokes[page] ?? []; }
  // Whether ink could still be lost by closing the tab, with saves failing.
  get isStuck() { return this.#failing && this.#dirty.size > 0; }

  // A new session of drawing: nothing held yet.
  open() {
    this.#base = {};
    this.#dirty = new Set();
    this.#show({});
  }

  // Bring the copies in line with the pages on screen. It has to answer to the stored drawing
  // ARRIVING, not only to the page turning: taken at the turn, a page with ink looked blank and
  // the next stroke was saved over what was there. Until then a page has no copy, and must not
  // take ink. A page with ink of its own, or a save in
  // flight (a read that lands meanwhile may be older), is left alone.
  //
  //   storedOn(page)   { at, strokes }, or null while it is not known
  // Answers the pages whose copy was replaced or let go: their undo steps mean nothing any more.
  follow(pages, storedOn, token) {
    const next = { ...this.#strokes };
    const reset = [];
    for (const page of pages) {
      if (this.#dirty.has(page) || this.#saving.has(page)) continue;
      const stored = storedOn(page);
      const have = next[page];
      if (!stored || (have && (have.length > 0 || stored.strokes.length === 0))) continue;
      next[page] = stored.strokes;
      this.#base[page] = { ...stored, token };
      reset.push(page);
    }
    for (const page of Object.keys(next).map(Number)) {
      if (pages.includes(page) || this.#dirty.has(page)) continue;
      delete next[page];
      reset.push(page);
    }
    if (reset.length) this.#show(next);
    return reset;
  }

  draw(page, strokes) {
    this.#show({ ...this.#strokes, [page]: strokes });
    this.#dirty.add(page);
    this.#saveIn(SAVE_AFTER_MS);
  }

  // Save everything now. Resolves true when nothing is left unsaved. A failed save keeps its pages
  // dirty, and is tried again when the failure may pass.
  async flush() {
    this.#stopTimer();
    const pages = [...this.#dirty];
    if (!pages.length) return true;
    this.#dirty = new Set();
    // Both halves of a spread can have ink to save at once.
    const results = await Promise.all(pages.map((page) => this.#save(page).then(
      ({ merged }) => ({ page, merged }),
      (error) => ({ page, error }),
    )));
    const pagesWhere = (test) => results.filter(test).map(({ page }) => page);
    const saved = pagesWhere((r) => !r.error);
    const merged = pagesWhere((r) => r.merged);
    if (saved.length) this.#on.saved(saved);
    if (merged.length) this.#on.merged(merged);

    const errors = results.filter((r) => r.error);
    if (!errors.length) {
      this.#failing = false;
      this.#retryMs = 0;
      return true;
    }
    errors.forEach(({ page }) => this.#dirty.add(page));
    if (!this.#failing) this.#on.failed(errors[0].error);
    this.#failing = true;
    if (errors.some(({ error }) => mayPass(error)) && !this.#timer) {
      this.#retryMs = Math.min(RETRY_LAST_MS, Math.max(RETRY_FIRST_MS, this.#retryMs * 2));
      this.#saveIn(this.#retryMs);
    }
    return false;
  }

  // Let the unsaved ink go.
  discard() {
    this.#stopTimer();
    this.#dirty = new Set();
    this.#failing = false;
    this.#retryMs = 0;
  }

  // The reader is going away while the app stays loaded: ordinary requests still finish, and a
  // conflict still merges. This is the last try, so `onLost(page, error)` has to say it out loud.
  leave(onLost) {
    this.#stopTimer();
    for (const page of this.#dirty) this.#save(page).catch((error) => onLost(page, error));
  }

  // The tab is closing: keepalive requests, the only kind that outlives the page. It covers the
  // pages whose save is in flight too: the tab is hidden first, which saves the ordinary way, and
  // those requests are cancelled with the page. Should one have landed after all, this copy is
  // refused as old, which does no harm.
  saveOnUnload() {
    const saves = [];
    for (const page of new Set([...this.#dirty, ...this.#saving.keys()])) {
      const base = this.#base[page];
      if (!base) continue;
      const strokes = this.strokesOf(page);
      this.#sent[page] = strokes; // a tab that is shown again builds on it
      saves.push({ data: { pageNumber: page, strokes, baseUpdatedAt: base.at }, token: base.token });
    }
    if (saves.length) this.#api.saveDrawingsOnUnload(saves);
  }

  #show(strokes) {
    this.#strokes = strokes;
    this.#on.changed(strokes);
  }

  #saveIn(ms) {
    this.#stopTimer();
    this.#timer = setTimeout(() => { this.#timer = null; this.flush(); }, ms);
  }

  #stopTimer() {
    clearTimeout(this.#timer);
    this.#timer = null;
  }

  // ONE save of a page at a time: the next waits, then goes with the base the first came back
  // with. Two with the same base ended in this tab's own ink being "merged" back into it: an
  // erased stroke returned, and the undo history was wiped.
  #save(page) {
    const before = this.#saving.get(page) ?? Promise.resolve();
    const run = before.catch(() => {}).then(() => this.#saveNow(page));
    this.#saving.set(page, run);
    const settle = () => { if (this.#saving.get(page) === run) this.#saving.delete(page); };
    run.then(settle, settle);
    return run;
  }

  async #saveNow(page) {
    let merged = false;
    for (let tries = 1; ; tries++) {
      const base = this.#base[page];
      if (!base) throw new Error('ink not loaded');
      const strokes = this.strokesOf(page);
      const sentBefore = this.#sent[page];
      this.#sent[page] = strokes;
      try {
        const res = await this.#api.saveDrawing({ pageNumber: page, strokes, baseUpdatedAt: base.at }, base.token);
        this.#rebase(page, res.data?.data);
        this.#on.landed(page);
        return { merged };
      } catch (error) {
        if (tries === MERGE_TRIES || !isChangedElsewhere(error)) throw error;
        const theirs = this.#rebase(page, error.response.data.data);
        const mine = this.strokesOf(page);
        // Our own ink (a save whose reply was lost): only build on it.
        if (sameInk(theirs, sentBefore) || sameInk(theirs, mine)) continue;
        merged = true;
        this.#show({ ...this.#strokes, [page]: mergeInk(base.strokes, mine, theirs) });
      }
    }
  }

  // From now on, this page's ink starts from the drawing the server says it holds.
  #rebase(page, drawing) {
    const strokes = drawing?.strokes ?? [];
    this.#base[page] = { at: drawing?.updatedAt ?? null, strokes, token: this.#base[page].token };
    return strokes;
  }
}
