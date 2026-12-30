import { listen } from '../../utils/listen';
import { storage } from '../../utils/safeStorage';
import { boundaryTime, buildPlan, elapsedOf, nextBoundaryAt, phaseAt, timerStatus } from '../../utils/timerCore';
import { unlockChime } from '../chime';
import { claimOnce } from './claimOnce';
import { cleanDuration, cleanSettings, keptSettings, keptState, MODES } from './stored';

const TICK_MS = 250;
// A hidden tab waits this long before it claims the end of a phase, so that a visible one, whose timers are not slowed
// down, gets to chime first.
const HIDDEN_CLAIM_DELAY_MS = 1200;
// An end found this late (the tab was frozen, or the browser closed) counts as seen, without a chime: a bell a minute
// after the fact is only noise.
const LATE_MS = 30000;
const BOUNDARY_SLACK_MS = 15;

const NOT_WAITING = { at: null, timer: null };
const NOTHING_SEEN = { runId: null, passed: 0 };
const passedBy = (run) => phaseAt(run.plan, elapsedOf(run, Date.now())).passed;

// The app's ONE timer: a stopwatch, a countdown and a clock, shared by every page (the Library's panel and the
// Dashboard show the same one), kept in localStorage, so that it survives a reload and works without an account, and
// the same in every tab, through the `storage` event.
//
// It lives outside React on purpose, like the zoom (services/zoom/pageZoom.js): a running display changes every second,
// and as a provider's state that would draw the whole Library again. Components subscribe to exactly what they show
// (hooks/useTimer.js), and are drawn again only when that text changes.
//
// The sums are all by the wall clock (utils/timerCore.js); nothing here counts ticks. The tick only decides how often a
// display LOOKS at the clock.
//
// Its events (onEvent) are { type, kind, done, settings }: 'phaseEnd' in every tab when a focus period, a break or the
// whole countdown ends, and 'announce' in the ONE tab that chimes for it.
export class TimerStore {
  #state = keptState.read();
  #settings = keptSettings.read();
  #now = Date.now();
  #listeners = new Set();
  #liveListeners = new Set();
  #eventListeners = new Set();
  #ticker = null;
  #boundary = NOT_WAITING;
  // The ends THIS tab has reacted to already, so that a reload, or a run that comes from another tab, doesn't replay
  // old ones.
  #seen = this.#seenIn(this.#state.timer.run);
  #claimed = new Set();

  // Bound, to be handed to useSyncExternalStore as they are.
  getState = () => this.#state;
  getSettings = () => this.#settings;
  getNow = () => this.#now;
  subscribe = (listener) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };
  // For a display of a running time: it hears of the changes AND of the tick.
  subscribeLive = (listener) => {
    const stop = this.subscribe(listener);
    this.#liveListeners.add(listener);
    this.#tickIfWatched();
    return () => {
      stop();
      this.#liveListeners.delete(listener);
      this.#tickIfWatched();
    };
  };

  onEvent(listener) {
    this.#eventListeners.add(listener);
    return () => this.#eventListeners.delete(listener);
  }

  // ── What can be done with it ──
  setMode(mode) {
    if (MODES.includes(mode) && mode !== this.#state.mode) this.#commit({ mode });
  }

  startStopwatch() {
    const { startedAt, accumulated } = this.#state.stopwatch;
    if (startedAt == null) this.#commit({ stopwatch: { startedAt: Date.now(), accumulated } });
  }

  pauseStopwatch() {
    const { stopwatch } = this.#state;
    if (stopwatch.startedAt == null) return;
    this.#commit({ stopwatch: { startedAt: null, accumulated: elapsedOf(stopwatch, Date.now()) } });
  }

  resetStopwatch() {
    this.#commit({ stopwatch: { startedAt: null, accumulated: 0 } });
  }

  // A run keeps the plan it started with.
  setDuration(ms) {
    const { run, duration } = this.#state.timer;
    const wanted = cleanDuration(Math.round(ms));
    if (!run && wanted !== duration) this.#setTimer({ duration: wanted });
  }

  // Starts, goes on, or starts again after the end. Called from a click, so the chime's sound is unlocked here too.
  startTimer() {
    unlockChime();
    const { run } = this.#state.timer;
    const status = timerStatus(run, Date.now());
    if (status === 'running') return;
    this.#setTimer({ run: status === 'paused' ? { ...run, startedAt: Date.now() } : this.#newRun() });
  }

  pauseTimer() {
    const { run } = this.#state.timer;
    if (timerStatus(run, Date.now()) !== 'running') return;
    this.#setTimer({ run: { ...run, startedAt: null, accumulated: elapsedOf(run, Date.now()) } });
  }

  resetTimer() {
    if (this.#state.timer.run) this.#setTimer({ run: null });
  }

  updateSettings(change) {
    const { intervals } = this.#settings;
    this.#settings = cleanSettings({ ...this.#settings, ...change, intervals: { ...intervals, ...change.intervals } });
    keptSettings.write(this.#settings);
    this.#notify();
  }

  // Follows the other tabs, and looks at the clock at once on coming back to this one. It also catches an end that
  // passed while the page was closed. Answers a function that stops it.
  attach() {
    const look = () => this.#look();
    const stops = [
      // A page restored from the back/forward cache, a hidden tab shown again, or a frozen page that goes on (a freeze
      // need not hide the page, so it brings no visibilitychange): its timers were stopped or slowed down. Not only when
      // it is visible: a page that goes on can still be reported as hidden, and its slowed tick would come a second late.
      listen(window, { storage: (e) => this.#follow(e), pageshow: look }),
      listen(document, { visibilitychange: look, resume: look }),
    ];
    this.#check();
    return () => {
      stops.forEach((stop) => stop());
      clearTimeout(this.#boundary.timer);
      this.#boundary = NOT_WAITING;
    };
  }

  // ── Changes ──
  #notify() {
    this.#listeners.forEach((listener) => listener());
  }

  #emit(event) {
    this.#eventListeners.forEach((listener) => listener({ ...event, settings: this.#settings }));
  }

  #look() {
    this.#now = Date.now();
    this.#notify();
    this.#check();
  }

  #commit(change) {
    this.#state = { ...this.#state, ...change };
    keptState.write(this.#state);
    this.#look();
  }

  #setTimer(change) {
    this.#commit({ timer: { ...this.#state.timer, ...change } });
  }

  #newRun() {
    const run = {
      id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      plan: buildPlan(this.#state.timer.duration, this.#settings.intervals),
      startedAt: Date.now(),
      accumulated: 0,
      announced: 0,
    };
    this.#seen = { runId: run.id, passed: 0 };
    return run;
  }

  // Another tab wrote something, or cleared everything (`key` null).
  #follow({ key, newValue, storageArea }) {
    if (storageArea !== storage.area()) return;
    const isCleared = key === null;
    if (isCleared || key === keptState.key) {
      this.#state = isCleared ? keptState.read() : keptState.parse(newValue);
      this.#look();
    }
    if (isCleared || key === keptSettings.key) {
      this.#settings = isCleared ? keptSettings.read() : keptSettings.parse(newValue);
      this.#notify();
    }
  }

  // ── The end of a phase: every tab reacts to it, and exactly one announces it ──
  #seenIn(run) {
    return run ? { runId: run.id, passed: passedBy(run) } : NOTHING_SEEN;
  }

  #check() {
    const { run } = this.#state.timer;
    if (run?.id !== this.#seen.runId) this.#seen = this.#seenIn(run);
    if (run) this.#react(run, passedBy(run));
    this.#awaitBoundary(run);
  }

  #react(run, passed) {
    if (passed > this.#seen.passed) {
      this.#seen = { runId: run.id, passed };
      this.#emit({ type: 'phaseEnd', kind: run.plan[passed - 1].kind, done: passed === run.plan.length });
    }
    if (passed > run.announced) this.#announce(run, passed);
  }

  #announce(run, passed) {
    const name = `${run.id}:${passed}`;
    if (this.#claimed.has(name)) return;
    this.#claimed.add(name);
    const endedAt = boundaryTime(run, passed); // null while it is paused
    const isLate = endedAt != null && Date.now() - endedAt > LATE_MS;
    const claim = () => this.#claim(run, passed, isLate ? null : `quran-timer:${name}`);
    if (document.visibilityState === 'hidden' && !isLate) setTimeout(claim, HIDDEN_CLAIM_DELAY_MS);
    else claim();
  }

  // `lock` is null for one that is late: only noted, so there is nothing to claim.
  async #claim(run, passed, lock) {
    const stored = keptState.read().timer.run;
    if (stored?.id !== run.id || stored.announced >= passed) return;
    if (lock && !(await claimOnce(lock))) return;
    // Built on what is STORED by now, not on this tab's copy: another tab may have just paused or reset it, and this
    // must not undo that.
    const latest = keptState.read();
    if (latest.timer.run?.id !== run.id) return;
    const isOver = passed === run.plan.length;
    this.#state = {
      ...latest,
      // The countdown is over: whatever was on screen gives way to the timer, so that its end is what is seen.
      mode: isOver ? 'timer' : latest.mode,
      timer: { ...latest.timer, run: { ...latest.timer.run, announced: passed } },
    };
    keptState.write(this.#state);
    this.#notify();
    if (lock) this.#emit({ type: 'announce', kind: run.plan[passed - 1].kind, done: isOver });
  }

  // One timeout, aimed at the exact moment the phase ends. It is no link in a chain of timers, so a tab in the
  // background, where only chained ones are held back, keeps it to within a second.
  #awaitBoundary(run) {
    const at = nextBoundaryAt(run, Date.now());
    if (at === this.#boundary.at) return;
    clearTimeout(this.#boundary.timer);
    this.#boundary = at == null ? NOT_WAITING : {
      at,
      timer: setTimeout(() => {
        this.#boundary = NOT_WAITING;
        this.#look();
      }, Math.max(0, at - Date.now()) + BOUNDARY_SLACK_MS),
    };
  }

  // ── The tick, only while something on screen shows a running time ──
  #tickIfWatched() {
    if (this.#liveListeners.size && !this.#ticker) this.#ticker = setInterval(() => this.#tick(), TICK_MS);
    if (!this.#liveListeners.size && this.#ticker) {
      clearInterval(this.#ticker);
      this.#ticker = null;
    }
  }

  #tick() {
    this.#now = Date.now();
    this.#liveListeners.forEach((listener) => listener());
    this.#check();
  }
}
