import { storage } from '../../utils/safeStorage';
import { MAX_DURATION_MS } from '../../utils/timerCore';

// The timer as it is kept in this browser: what it is doing, and its settings. What is stored is not to be trusted
// (another version of the app, a hand edit): every field is checked, and anything odd goes back to its default.

export const MODES = ['stopwatch', 'timer', 'clock'];

const DEFAULT_STATE = {
  mode: 'timer',
  stopwatch: { startedAt: null, accumulated: 0 },
  timer: { duration: 10 * 60000, run: null },
};
const DEFAULT_SETTINGS = {
  chime: true,
  volume: 0.7,
  intervals: { enabled: false, breakMin: 5, rounds: 4 },
  notify: false,
  pauseRecitation: false,
  clock24: false,
  clockSeconds: true,
  titleTime: false,
  advancedOpen: false,
};
const SWITCHES = Object.keys(DEFAULT_SETTINGS).filter((name) => typeof DEFAULT_SETTINGS[name] === 'boolean');

const isObject = (value) => !!value && typeof value === 'object';
const finite = (value, fallback) => (Number.isFinite(value) ? value : fallback);
const within = (value, low, high) => Math.min(high, Math.max(low, value));
const whole = (value, fallback, low, high) => within(Math.round(finite(value, fallback)), low, high);

export const cleanDuration = (ms, fallback = 0) => within(finite(ms, fallback), 1000, MAX_DURATION_MS);

const isPhase = (phase) => ['focus', 'break'].includes(phase?.kind) && Number.isFinite(phase.ms) && phase.ms > 0;

const cleanRun = (raw) => {
  if (!isObject(raw) || !Array.isArray(raw.plan)) return null;
  const plan = raw.plan.filter(isPhase)
    .map(({ kind, ms, round, rounds }) => ({ kind, ms, round: finite(round, 1), rounds: finite(rounds, 1) }));
  if (!plan.length) return null;
  return {
    id: typeof raw.id === 'string' ? raw.id : `r${Date.now()}`,
    plan,
    startedAt: finite(raw.startedAt, null),
    accumulated: Math.max(0, finite(raw.accumulated, 0)),
    announced: whole(raw.announced, 0, 0, plan.length),
  };
};

const cleanState = (raw) => {
  if (!isObject(raw)) return DEFAULT_STATE;
  return {
    mode: MODES.includes(raw.mode) ? raw.mode : DEFAULT_STATE.mode,
    stopwatch: {
      startedAt: finite(raw.stopwatch?.startedAt, null),
      accumulated: Math.max(0, finite(raw.stopwatch?.accumulated, 0)),
    },
    timer: {
      duration: cleanDuration(raw.timer?.duration, DEFAULT_STATE.timer.duration),
      run: cleanRun(raw.timer?.run),
    },
  };
};

export const cleanSettings = (raw) => {
  if (!isObject(raw)) return DEFAULT_SETTINGS;
  const { volume, intervals } = DEFAULT_SETTINGS;
  const switches = SWITCHES.map((name) => [name, typeof raw[name] === 'boolean' ? raw[name] : DEFAULT_SETTINGS[name]]);
  return {
    ...Object.fromEntries(switches),
    volume: within(finite(raw.volume, volume), 0, 1),
    intervals: {
      enabled: typeof raw.intervals?.enabled === 'boolean' ? raw.intervals.enabled : intervals.enabled,
      breakMin: whole(raw.intervals?.breakMin, intervals.breakMin, 1, 120),
      rounds: whole(raw.intervals?.rounds, intervals.rounds, 1, 20),
    },
  };
};

const parseJSON = (text) => {
  try { return JSON.parse(text); } catch { return null; }
};
//   parse(text)   as another tab's `storage` event has it
const keptAt = (key, clean) => ({
  key,
  read: () => clean(storage.getJSON(key)),
  write: (value) => storage.setJSON(key, value), // blocked or full: it goes on in this tab
  parse: (text) => clean(parseJSON(text)),
});
export const keptState = keptAt('timerState', cleanState);
export const keptSettings = keptAt('timerSettings', cleanSettings);
