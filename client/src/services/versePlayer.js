import { getAyahAudioUrl, getFallbackAyahAudioUrl } from './quranApi';
import { touchVerse } from './audioEdge';
import { keyOfOrd } from '../utils/verseIndex';

// The recitation's two <audio> elements, by turns: while one plays, the other loads the verse
// that comes next, so the change of verse costs no fetch and no decode. That is what removes
// the audible gap between verses. Verses are global ayah numbers (1 to 6236).
//
// What each element holds, AND how far it actually got: 'loading' until it reports it can
// play, 'ready' once it has, 'failed' when the load broke. The verse alone was not enough. It
// recorded the INTENT to load, so a change of verse that trusted it would adopt an element
// whose download had failed, and then sit in silence for good. Only a 'ready' element may ever
// take over.
//
// The audio CDN answers 502 for a COLD file, one nobody has asked for lately, and then serves
// the very same address fine: the origin fails while the edge fills. Measured, a cold file
// turned 200 somewhere between its 2nd and 8th request. So ONE failure does not mean "this
// verse has no recitation", and calling it an error is what produced "could not play" on
// verses that play perfectly a second later. Every load therefore gets retries, with budgets
// of two sizes, because the two failures cost different things. The preload is by definition
// the cold request, and its giving up is invisible: the verse is loaded again when it comes
// round, with a fresh budget. The verse the reader is waiting on is the one to be patient with.
const RETRIES_WAITING = 6;
const RETRIES_PRELOAD = 3;
const RETRY_MS = 400;
// A few files the CDN cannot serve at all, however often it is asked. For the verse the reader
// is waiting on, there is then one more road: the same recording from a second source
// (getFallbackAyahAudioUrl), with a short budget of its own. The CDN stays first for every
// load, and a preload never goes there: nobody is waiting on it.
const RETRIES_SECOND_SOURCE = 2;
const STALL_MS = 2500;
const HAVE_FUTURE_DATA = 3;

const noRetry = () => ({ ord: null, tries: 0, timer: null, secondSource: false });
const rewind = (el) => {
  try { el.currentTime = 0; } catch { /* not seekable yet: it starts at 0 anyway */ }
};

export class VersePlayer {
  // `on` tells the reader's screen: buffering(yes), failed(yes), stopped() when it could not
  // go on by itself.
  constructor(on) {
    this.on = on;
    this.els = [null, null];
    this.held = [{ ord: null, status: 'idle' }, { ord: null, status: 'idle' }];
    this.retries = [noRetry(), noRetry()];
    this.active = 0;
    this.attach = [0, 1].map((i) => (el) => { this.els[i] = el; });
    // What the reader's screen says, for the timers and promises below (see sync).
    this.now = { ord: null, playing: false, reciter: null, rate: 1 };
    this.lastProgress = 0; // when the active element last proved it was moving

    // The hand-over (services/handover.js). `early` is the next verse once it has been started
    // ahead of the end of this one, until that end makes it the current one. `starting` is a
    // start being timed, `startDelays` how long the last ones took from play() to sound on this
    // device. `canOverlap` goes false for the session if the platform pauses one element
    // because the other started. `letGo` is a verse whose silent tail was cut on purpose.
    this.early = null;
    this.starting = null;
    this.startDelays = [];
    this.canOverlap = true;
    this.letGo = null;
  }

  // Called as soon as the screen changes, so nothing here acts on an older state.
  sync(now) { this.now = now; }

  get activeEl() { return this.els[this.active]; }
  isActive(el) { return el != null && el === this.activeEl; }
  holds(i, ord) { return ord != null && this.held[i].ord === ord; }
  isReady(i, ord) { return this.holds(i, ord) && this.held[i].status === 'ready'; }
  moved() { this.lastProgress = performance.now(); }

  // load() resets playbackRate to defaultPlaybackRate (the media element spec), so a rate set
  // before a load was undone by it: every preloaded verse came up at normal speed whatever the
  // speed control said. Setting the default as well makes the speed survive a load.
  applyRate(el) {
    if (!el) return;
    const { rate } = this.now;
    if (el.defaultPlaybackRate !== rate) el.defaultPlaybackRate = rate;
    if (el.playbackRate !== rate) el.playbackRate = rate;
  }

  applyRates() { this.els.forEach((el) => this.applyRate(el)); }

  // The one way an element is pointed at a verse, so the recorded status can never drift from
  // what the element is really doing.
  load(i, ord) {
    const el = this.els[i];
    if (!el) return;
    this.held[i] = { ord, status: 'loading' };
    const { reciter } = this.now;
    const retry = this.retries[i];
    el.src = (retry.ord === ord && retry.secondSource && getFallbackAyahAudioUrl(reciter, keyOfOrd(ord)))
      || getAyahAudioUrl(reciter, ord);
    this.applyRate(el);
    el.load();
    this.applyRate(el); // and once more after, for an engine that resets it anyway
  }

  // Hands an element back empty: no pending retry, no download in flight. The status is cleared
  // BEFORE the src goes, because dropping a src fires `error`, and that must not be taken for a
  // verse failing.
  release(i) {
    this.forgetRetry(i);
    this.held[i] = { ord: null, status: 'idle' };
    if (this.early?.idx === i) this.early = null;
    const el = this.els[i];
    if (!el) return;
    el.pause();
    el.removeAttribute('src');
    el.load();
  }

  forgetRetry(i) {
    clearTimeout(this.retries[i].timer);
    this.retries[i] = noRetry();
  }

  // The element says it has real audio. Nothing else makes it 'ready'.
  markReady(el) {
    const i = this.els.indexOf(el);
    if (i < 0) return;
    const { ord } = this.held[i];
    if (ord == null) return;
    this.held[i].status = 'ready';
    if (this.retries[i].ord === ord) this.forgetRetry(i);
    if (i === this.active) {
      this.moved();
      this.on.buffering(false);
      this.on.failed(false);
    }
  }

  // One element's load broke. The same retry runs whichever one it was, waiting a little longer
  // each time; what differs is what a failure may touch. The verse the reader is waiting on
  // shows "loading" and, once its attempts are spent, the error. A preload fails in silence.
  // While a retry is armed further calls do nothing, so an `error` event and a rejected play()
  // for the same verse cost one attempt between them.
  fail(i, ord) {
    if (!this.holds(i, ord)) return; // playback has moved on
    if (this.held[i].status === 'failed') return;
    this.held[i].status = 'failed';
    if (this.early?.idx === i) this.early = null; // it broke: the end of the verse takes the ordinary road

    const waitedOn = i === this.active && ord === this.now.ord;
    const retry = this.retries[i];
    if (retry.ord !== ord) Object.assign(retry, { ord, tries: 0, secondSource: false });

    if (retry.tries < this.budgetOf(retry, waitedOn)) {
      // One extra request at the edge beside the element's own: repeated requests are what
      // fill it. (The second source is an ordinary origin with no cold edge to warm.)
      if (waitedOn && !retry.secondSource) touchVerse(this.now.reciter, ord);
      retry.tries += 1;
      if (waitedOn) this.on.buffering(true); // it is still trying: "loading", not "broken"
      this.loadAgain(i, ord, RETRY_MS * retry.tries);
      return;
    }
    if (!waitedOn) return;
    if (!retry.secondSource && getFallbackAyahAudioUrl(this.now.reciter, keyOfOrd(ord))) {
      Object.assign(retry, { tries: 0, secondSource: true });
      this.on.buffering(true);
      this.loadAgain(i, ord, 0); // at once: the waiting has been done already
      return;
    }
    this.on.buffering(false);
    this.on.failed(true);
    this.on.stopped();
  }

  budgetOf({ secondSource }, waitedOn) {
    if (!waitedOn) return RETRIES_PRELOAD;
    return secondSource ? RETRIES_SECOND_SOURCE : RETRIES_WAITING;
  }

  loadAgain(i, ord, delay) {
    const retry = this.retries[i];
    clearTimeout(retry.timer);
    retry.timer = setTimeout(() => {
      if (!this.holds(i, ord)) return; // a retry must never drag the reader back to a verse they have left
      this.load(i, ord);
      if (i !== this.active || ord !== this.now.ord) return;
      this.moved(); // a clean window for the stall check
      if (this.now.playing) this.start(i, ord);
    }, delay);
  }

  // play() rejects for three unrelated reasons, and swallowing all three is what let a dead
  // element stall in silence. AbortError is ordinary traffic: a new load or a pause cut the
  // play short. NotAllowedError is the autoplay policy wanting a press, which no retry can
  // supply. Anything else is the source refusing to start, which is what `error` reports too.
  start(i, ord) {
    const el = this.els[i];
    this.applyRate(el);
    // Only a start of an element that has its audio is timed: a cold one would be timing the
    // download instead.
    if (el?.paused && el.readyState >= HAVE_FUTURE_DATA) {
      this.starting = { idx: i, at: performance.now(), from: el.currentTime, delays: [] };
    }
    el?.play()?.catch?.((error) => {
      if (error?.name === 'AbortError') return;
      if (error?.name !== 'NotAllowedError') { this.fail(i, ord); return; }
      this.on.stopped();
      this.on.buffering(false);
    });
  }

  // Takes back an early start that is not going to happen after all. The element is silenced
  // and rewound, so it is still ready to take over.
  cancelEarly() {
    if (!this.early) return;
    const el = this.els[this.early.idx];
    this.early = null;
    if (!el) return;
    el.pause();
    rewind(el);
  }

  pause() {
    this.cancelEarly();
    this.activeEl?.pause();
  }

  // Goes on with the verse that is loaded. If its last load FAILED, pressing play is a
  // deliberate second chance: it is fetched again with a full budget.
  resume() {
    const { ord } = this.now;
    this.moved();
    if (ord != null && this.held[this.active].status === 'failed') {
      this.forgetRetry(this.active);
      this.on.failed(false);
      this.on.buffering(true);
      this.load(this.active, ord);
    }
    this.start(this.active, ord);
  }

  // Says the current verse again from its beginning, without loading it again.
  replay() {
    const el = this.activeEl;
    if (!el) return;
    this.cancelEarly(); // the end leads back here, so nothing may have started after it
    el.currentTime = 0;
    this.moved();
    this.start(this.active, this.now.ord);
  }

  stop() {
    this.release(0);
    this.release(1);
    this.active = 0;
  }

  // Another reciter: the same verses, different files.
  dropFiles() {
    this.release(1 - this.active);
    this.held[this.active] = { ord: null, status: 'idle' };
  }

  // Makes `ord` the current verse, and plays it if the recitation is playing.
  show(ord) {
    if (this.adoptEarly(ord)) return;
    const other = 1 - this.active;
    if (this.isReady(other, ord) && !this.isReady(this.active, ord)) {
      this.activeEl?.pause();
      this.active = other;
    } else if (this.holds(other, ord) && !this.isReady(other, ord)) {
      // The other element was told to load this verse but never got it. Let it go: the active
      // one takes the verse with the retries behind it, and the other is free for the verse
      // after this one. A late start is fine; a silent stall is not.
      this.release(other);
    }
    const el = this.activeEl;
    if (!el) return;
    this.on.failed(false);
    this.moved();
    const held = this.held[this.active];
    if (held.ord !== ord || held.status === 'failed') this.load(this.active, ord);
    else if (el.currentTime > 0) rewind(el);
    this.applyRate(el);
    if (this.now.playing) this.start(this.active, ord);
  }

  // The hand-over may have started this verse already, so that it was heard the instant the last
  // one ran out. Then it is taken exactly as it is: no rewind, no second play(). An early start
  // of some OTHER verse (the reader aimed elsewhere meanwhile) is taken back.
  adoptEarly(ord) {
    if (!this.early) return false;
    const { idx } = this.early;
    const isIt = this.early.ord === ord && this.holds(idx, ord) && this.els[idx] && !this.els[idx].paused;
    if (!isIt) {
      this.cancelEarly();
      return false;
    }
    this.early = null;
    if (this.active !== idx) {
      this.activeEl?.pause();
      this.active = idx;
    }
    this.on.failed(false);
    this.moved();
    return true;
  }

  // Loads the verse that comes next into the idle element. If that one has it, or failed on it
  // with a retry of its own pending, starting over would not help.
  prepare(ord) {
    const idle = 1 - this.active;
    if (this.holds(idle, ord)) return;
    this.els[idle]?.pause();
    this.load(idle, ord);
  }

  // A media element can go quiet without ever firing `error`: the request hangs, or it was
  // handed a src it never managed to load. If it has not moved for a while and has nothing to
  // play, the silence is treated as the failure it is.
  checkForStall() {
    const el = this.activeEl;
    if (!el || el.ended || performance.now() - this.lastProgress < STALL_MS) return;
    if (el.readyState < HAVE_FUTURE_DATA) {
      this.on.buffering(true);
      this.fail(this.active, this.now.ord);
    } else if (el.paused) { // it has audio and simply isn't playing it
      this.moved();
      this.start(this.active, this.now.ord);
    }
  }

  // ── What the elements report. Only the ACTIVE one moves what the reader sees; readiness and
  // failure are recorded for both.
  onWaiting(el) { if (this.isActive(el)) this.on.buffering(true); }
  onTimeUpdate(el) { if (this.isActive(el)) this.moved(); }
  onPlaying(el) {
    if (!this.isActive(el)) return;
    this.moved();
    this.on.buffering(false);
    this.on.failed(false);
  }

  onError(el) {
    const i = this.els.indexOf(el);
    if (i >= 0) this.fail(i, this.held[i].ord);
  }

  // Some platforms (older iOS among them) will not play two media elements at once, and pause
  // the one already playing when another starts. An early start would then cut the end off a
  // verse. If that is ever seen, the early start is taken back, the verse is finished, and every
  // later change of verse waits for the end. Pauses the app makes itself never get past the
  // checks here: each takes the early start back first, and a natural end has `ended` set.
  onPause(el) {
    const cut = this.letGo;
    if (cut && el === this.els[cut.idx] && performance.now() - cut.at < 1000) { this.letGo = null; return; }
    if (!this.early || !this.isActive(el) || el.ended) return;
    if (!this.holds(this.active, this.now.ord)) return; // being released, not interrupted
    this.canOverlap = false;
    this.cancelEarly();
    this.start(this.active, this.now.ord);
  }
}
