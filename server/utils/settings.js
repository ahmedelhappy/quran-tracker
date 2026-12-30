// The settings a person can change, and what each one may be. Onboarding and the
// profile both save the plan fields, so both accept and refuse exactly the same
// values (L-18).

const { badRequest } = require('./httpError');
const { requirePage } = require('./pageNumbers');

const INTENSITIES = ['light', 'standard', 'strong'];
const DIRECTIONS = ['fromStart', 'fromEnd'];
const LANGUAGES = ['en', 'ar'];
const MIN_DAILY_GOAL = 0.5;
const MAX_DAILY_GOAL = 10;
const MAX_RECENT_REVIEWS = 20;
const MAX_CYCLE_REVIEWS = 40;
const MAX_NAME_LENGTH = 50;
const DISPLAY_NAME_LENGTH = { min: 3, max: 30 };

const oneOf = (options, code, message) => (value) => {
  if (!options.includes(value)) throw badRequest(message, code);
  return value;
};

// The type gate already turns 'true' and 'false' into booleans; this keeps the value
// right on its own as well, since Boolean('false') is true.
const flag = (value) => value === true || value === 'true';

const offDays = (days) => {
  if (!Array.isArray(days) || !days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) {
    throw badRequest('offDays must be an array of integers between 0 (Sun) and 6 (Sat)', 'INVALID_OFF_DAYS');
  }
  return days;
};

// A review count, or null to go back to the automatic one. A number out of range is
// ignored rather than refused (undefined leaves the field out), as it always was.
const reviewCount = (max) => (value) => {
  if (value === null) return null;
  const n = parseInt(value, 10);
  return n >= 0 && n <= max ? n : undefined;
};

// A page to start from, or null for none.
const startPage = (field) => (value) => (value === null ? null : requirePage(value, field, 'INVALID_PAGE'));

const name = (value) => {
  if (!value || !value.trim()) throw badRequest('Name cannot be empty', 'NAME_REQUIRED');
  if (value.length > MAX_NAME_LENGTH) throw badRequest(`Name cannot exceed ${MAX_NAME_LENGTH} characters`, 'NAME_TOO_LONG');
  return value.trim();
};

const dailyGoal = (value) => {
  const pages = parseFloat(value);
  if (!(pages >= MIN_DAILY_GOAL && pages <= MAX_DAILY_GOAL)) {
    throw badRequest(`Daily pages must be between ${MIN_DAILY_GOAL} and ${MAX_DAILY_GOAL}`, 'INVALID_DAILY_GOAL');
  }
  return pages;
};

// The name the leaderboard shows, the only one other people ever see. Empty or null
// takes it away.
const displayName = (value) => {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return null;
  const { min, max } = DISPLAY_NAME_LENGTH;
  if (trimmed.length < min || trimmed.length > max) {
    throw badRequest(`Display name must be ${min} to ${max} characters`, 'DISPLAY_NAME_LENGTH');
  }
  return trimmed;
};

const PLAN_RULES = {
  reviewIntensity: oneOf(INTENSITIES, 'INVALID_REVIEW_INTENSITY', 'reviewIntensity must be "light", "standard", or "strong"'),
  offDays,
  recentReviewCount: reviewCount(MAX_RECENT_REVIEWS),
  cycleReviewCount: reviewCount(MAX_CYCLE_REVIEWS),
  memorizationDirection: oneOf(DIRECTIONS, 'INVALID_DIRECTION', 'memorizationDirection must be "fromStart" or "fromEnd"'),
  newMemorizationStartPage: startPage('newMemorizationStartPage'),
};

const PROFILE_RULES = {
  name,
  dailyNewPages: dailyGoal,
  ...PLAN_RULES,
  language: oneOf(LANGUAGES, 'INVALID_LANGUAGE', 'language must be "en" or "ar"'),
  pauseNewMemorization: flag,
  pausedFromOnboarding: flag,
  cycleReviewStartPage: startPage('cycleReviewStartPage'),
  displayName,
  leaderboardOptIn: flag,
};

// The fields of `body` that have a rule, checked and ready to $set. Fields that were not
// sent are left out, so a partial update stays partial. The first one that breaks its
// rule is refused with a 400.
const parseWith = (rules) => (body) => {
  const update = {};
  for (const [field, parse] of Object.entries(rules)) {
    const value = body[field] === undefined ? undefined : parse(body[field]);
    if (value !== undefined) update[field] = value;
  }
  return update;
};

module.exports = {
  MIN_DAILY_GOAL,
  MAX_DAILY_GOAL,
  parsePlanSettings: parseWith(PLAN_RULES),
  parseProfile: parseWith(PROFILE_RULES),
};
