import { getLeadingSilenceMs } from './quranApi';
import { matchesDuration, peekVerseEdges } from './verseEdges';

// The hand-over: starting the next verse in time to be HEARD on time.
//
// Waiting for `ended` puts dead air between every two verses. It fires once the last sample has
// played, then React renders, then the next element's play() still has to start its audio
// pipeline: 92 to 177 ms of silence at every verse, cutting off the room tone mid-breath. So
// while a verse plays its clock is read every frame, and the next verse's element, only once it
// is ready, is started so that it becomes audible as this one runs out.
//
// How far ahead is capped at EVERY boundary by the silence this verse ends with, plus the exact
// zeros the next file opens with, both measured on the files themselves (verseEdges.js). Were
// the device's delay somehow zero, the next verse could still only land on silence, never on a
// final letter. Nothing is faded and no sound overlaps sound.
//
// `ended` still drives everything else: the counts, the passage, the page and the highlight, so
// the verse shown changes when the new one is heard, not when its element is started. Anything
// uncertain is left to `ended` too: the next file not ready, a duration that moved while
// playing, a hidden tab (no frames), a verse said again, the end.

// Used until this device's own delay from play() to sound has been measured, and deliberately
// LOW: guessing short starts the next verse a hair late, never early. The margin aims every
// start a little late for the same reason.
const DELAY_GUESS_MS = 20;
const LATE_MARGIN_MS = 8;
// Measured silence is never used right up to the sound beside it, against the edge of a 10 ms
// analysis window landing on a fading letter.
const EDGE_GUARD_MS = 30;
// What the 'tight' pause setting trims the silence between two verses down to.
const TIGHT_PAUSE_MS = 150;
// How much leading digital silence is an encoder's doing rather than the recording's: up to
// 50 ms past the reciter's measured floor of it, and never over 100 ms. A longer run of zeros
// is the recording's own pause, and is played as it is.
const ENCODER_SPREAD_MS = 50;
const ENCODER_MAX_MS = 100;
// That lead was measured with Chrome's decoder. Another engine may trim an MP3's start
// differently, so elsewhere the next verse just starts on time.
const TRUST_LEADING_ZEROS = typeof navigator !== 'undefined'
  && !!navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium');

const CLOCK_WINDOW_MS = 500;
const MIN_READINGS = 4;
const MAX_DISAGREEMENT_MS = 150;
const TIMER_FROM_MS = 40; // closer than this a timer takes over from the frames
const KEPT_DELAYS = 7;

const byValue = (x, y) => x - y;
const median = (numbers) => [...numbers].sort(byValue)[Math.floor(numbers.length / 2)];
// Errs SHORT, which starts the next verse a touch late rather than early.
const lowerMedian = (numbers) => [...numbers].sort(byValue)[Math.floor((numbers.length - 1) / 2)];

// When to start the next verse, from where in its file, and when to let go of this one. Times
// are in ms on one clock; file times are divided by the playback rate.
//   end          when this verse's sound runs out
//   tail, head   the silence it ends with, and the silence the next one opens with (0: unknown)
//   zeros        how much of `head` is encoder padding, which can play under this verse
//   tight        the "short" pause: silence beyond TIGHT_PAUSE_MS comes off, the next verse's
//                opening first (it starts further in), then this verse's end (cut early)
//   delay        what a play() takes to be heard here
export const planStart = ({ end, rate, tail, head, zeros, tight, delay }) => {
  let skip = 0;
  let cut = 0;
  const excess = (tail + head) / rate - TIGHT_PAUSE_MS;
  if (tight && excess > 0) {
    skip = Math.min(excess * rate, Math.max(0, head - EDGE_GUARD_MS));
    cut = Math.max(0, Math.min((excess - skip / rate) * rate, tail - EDGE_GUARD_MS));
  }
  const stopAt = end - cut / rate;
  const zerosLeft = Math.max(0, zeros - skip);
  const silence = (Math.max(0, tail - cut - EDGE_GUARD_MS) + zerosLeft) / rate;
  const early = Math.max(0, Math.min(delay - LATE_MARGIN_MS + zerosLeft / rate, silence));
  return { skip, at: stopAt - early, stopAt: cut > 0 ? stopAt : null };
};

// A playing element's clock. currentTime does not move smoothly: it holds still for 17 to 30 ms
// at a time and then jumps, so one reading can be stale by that much. Only FRESH readings are
// kept, and the end is projected from the median of the last half second of them, so a verse is
// handed over on time even while its clock freezes.
export const createClock = () => {
  let seen = []; // [now, currentTime, rate]
  return {
    read(el, now) {
      const last = seen.at(-1);
      if (last && last[1] === el.currentTime) return;
      // A clock that went BACK is a repeat or a seek: what it said before belongs to a pass that
      // is over, and would project that pass's end onto this one.
      if (last && el.currentTime < last[1]) seen = [];
      seen.push([now, el.currentTime, el.playbackRate || 1]);
      seen = seen.filter(([at]) => now - at <= CLOCK_WINDOW_MS);
    },
    // When the position `end` (seconds) is reached, or null while that is not known yet.
    reaches(end) {
      if (seen.length < MIN_READINGS) return null;
      return median(seen.map(([at, time, rate]) => at + ((end - time) * 1000) / rate));
    },
  };
};

// Looks after one verse's hand-over while it plays; answers the function that ends it.
//   nextOrd()   the verse that follows the end of this one, or null when none does
//   tight       the pause setting
//   onLetGo()   acts as if the verse had ended ('tight' cuts its silent tail)
export const watchHandover = (player, { nextOrd, tight, onLetGo }) => {
  const clock = createClock();
  let frame = 0;
  let startTimer = 0;
  let cutTimer = 0;
  let firstDuration = null; // if it moves while playing, it isn't known

  const canStart = (el, idleEl) => el && idleEl && !el.paused && !el.ended && !el.seeking
    && idleEl.paused && !idleEl.seeking;

  // The two elements of the coming hand-over, or null when there is to be no early start.
  const pair = () => {
    if (player.early || !player.canOverlap) return null;
    const next = nextOrd();
    const { active } = player;
    const idle = 1 - active;
    if (next == null || !player.holds(active, player.now.ord) || !player.isReady(idle, next)) return null;
    const [el, idleEl] = [player.els[active], player.els[idle]];
    if (!canStart(el, idleEl) || !Number.isFinite(el.duration) || el.duration <= 0) return null;
    firstDuration ??= el.duration;
    return el.duration === firstDuration ? { next, idle, el, idleEl } : null;
  };

  const plan = () => {
    const over = pair();
    if (!over) return null;
    const { next, idle, el, idleEl } = over;
    const rate = el.playbackRate || 1;
    const { reciter, ord } = player.now;
    // The edges of the two files, only if they were measured on these very files. Unknown
    // counts as no silence at all.
    const known = (edges, file) => (matchesDuration(edges, file.duration) ? edges : null);
    const mine = known(peekVerseEdges(reciter, ord), el);
    const theirs = known(peekVerseEdges(reciter, next), idleEl);

    // `duration` is the browser's estimate, and on a file without a Xing header it counts the
    // trailing ID3 tag as audio (8 to 32 ms too long). The measured length counts frames.
    const endPosition = mine ? Math.min(el.duration, mine.durMs / 1000) : el.duration;
    const end = clock.reaches(endPosition);
    if (end == null) return null;
    // If the projection disagrees with the clock as it reads right now, the readings are from
    // some other stretch of playback.
    const byNow = performance.now() + ((endPosition - el.currentTime) * 1000) / rate;
    if (Math.abs(end - byNow) > MAX_DISAGREEMENT_MS) return null;

    const floor = getLeadingSilenceMs(reciter);
    const zeros = TRUST_LEADING_ZEROS
      ? Math.min(theirs ? theirs.headZerosMs : floor, floor + ENCODER_SPREAD_MS, ENCODER_MAX_MS)
      : 0;
    const start = planStart({
      end, rate, zeros,
      tail: mine?.tailSilenceMs ?? 0,
      head: theirs?.headSilenceMs ?? 0,
      tight: tight && mine != null && theirs != null,
      delay: player.startDelays.length ? lowerMedian(player.startDelays) : DELAY_GUESS_MS,
    });
    // The next verse has to be waiting at the point it will start from.
    if (Math.abs(idleEl.currentTime * 1000 - start.skip) > 2) {
      idleEl.currentTime = start.skip / 1000;
      return null;
    }
    return { idle, next, ...start };
  };

  const letGo = (idx, ord) => {
    const el = player.els[idx];
    const { early } = player;
    if (!early || early.ord === ord || player.active !== idx || !el || el.paused) return;
    player.letGo = { idx, at: performance.now() }; // so onPause knows it was us
    el.pause();
    onLetGo();
  };

  const startNext = () => {
    startTimer = 0;
    const p = plan();
    if (!p) return; // the next frame looks again
    const wait = p.at - performance.now();
    if (wait > 4) { startTimer = setTimeout(startNext, wait); return; }
    const { active, now: { ord } } = player;
    player.early = { idx: p.idle, ord: p.next };
    player.start(p.idle, p.next);
    if (p.stopAt != null) cutTimer = setTimeout(() => letGo(active, ord), Math.max(0, p.stopAt - performance.now()));
  };

  // How long the last timed play() took to be heard. For its first 100 ms or so a clock runs
  // AHEAD of where it settles, which read as 3 to 19 ms against a steady 59 to 76 ms and started
  // verses early. So the delay is back-dated from fresh readings 0.25 to 0.6 s in.
  const measureStart = () => {
    const { starting } = player;
    if (!starting) return;
    const el = player.els[starting.idx];
    const into = el ? el.currentTime - starting.from : 0;
    if (!el || el.paused || into > 0.6) {
      player.starting = null;
      const ms = starting.delays.length >= 3 ? median(starting.delays) : -1;
      if (ms >= 0 && ms < 300) player.startDelays = [...player.startDelays, ms].slice(-KEPT_DELAYS);
      return;
    }
    if (into < 0.25 || el.currentTime === starting.lastTime) return;
    starting.lastTime = el.currentTime;
    starting.delays.push(performance.now() - starting.at - (into * 1000) / (el.playbackRate || 1));
  };

  const onFrame = () => {
    frame = requestAnimationFrame(onFrame);
    measureStart();
    const el = player.activeEl;
    if (el && !el.paused) clock.read(el, performance.now());
    if (startTimer) return;
    const p = plan();
    const wait = p ? p.at - performance.now() : Infinity;
    if (wait <= TIMER_FROM_MS) startTimer = setTimeout(startNext, Math.max(0, wait));
  };

  frame = requestAnimationFrame(onFrame);
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(startTimer);
    clearTimeout(cutTimer);
  };
};
