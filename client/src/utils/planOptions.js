// What the plan's controls offer (components/plan), shared by Onboarding and
// Settings, and the arithmetic behind the numbers they show.
import { SURAH_PAGES } from '../data/surahPages';
import { JUZ_RANGES } from '../data/juzRanges';

export const TOTAL_PAGES = 604;

// ── New pages ────────────────────────────────────────────────────────────────
export const PAGE_CHOICES = [0.5, 1, 2, 5];
export const PAGES_MIN = 0.5;
export const PAGES_MAX = 10;
// A typed number of pages as the plan can hold it: halves, 0.5 to 10. null when
// it is not a number in that range.
export const parsePages = (text) => {
  const n = parseFloat(text);
  return Number.isFinite(n) && n >= PAGES_MIN && n <= PAGES_MAX ? Math.round(n * 2) / 2 : null;
};

// ── Review ───────────────────────────────────────────────────────────────────
// The server's own rule (computeDailyReviewTarget in progressController.js): the
// memorized pages spread over 14, 10 or 7 days, at most 40 a day; a Hafiz has a
// schedule of his own.
export const PACES = ['light', 'standard', 'strong'];
const PACE_DAYS = { light: 14, standard: 10, strong: 7 };
const HAFIZ_PAGES = { light: 40, standard: 60, strong: Math.ceil(TOTAL_PAGES / 7) };
export const MAX_REVIEWS = 40;

// { pages: a day, days: until everything has come round } for a pace. With
// nothing memorized there is nothing to count: pages is null and days nominal.
export const paceLoad = (pace, memorized) => {
  const total = Math.ceil(memorized ?? 0);
  if (total <= 0) return { pages: null, days: PACE_DAYS[pace] };
  const pages = total >= TOTAL_PAGES ? HAFIZ_PAGES[pace] : Math.min(Math.ceil(total / PACE_DAYS[pace]), MAX_REVIEWS);
  return { pages, days: Math.max(1, Math.ceil(total / pages)) };
};

// ── Where to start ───────────────────────────────────────────────────────────
// Every Juz and surah with the page it starts on, as option values ("juz-2",
// "surah-18"). Several short surahs share a page, so a page alone cannot say
// which of them was picked; `optionForPage` gives the best name for one.
export const startPageOf = (option) => {
  const [unit, n] = String(option).split('-');
  return unit === 'juz'
    ? JUZ_RANGES.find((j) => j.juz === Number(n))?.start ?? null
    : SURAH_PAGES.find((s) => s.number === Number(n))?.start ?? null;
};
export const optionForPage = (page) => {
  const juz = JUZ_RANGES.find((j) => j.start === page);
  if (juz) return `juz-${juz.juz}`;
  const surah = SURAH_PAGES.find((s) => s.start === page);
  return surah ? `surah-${surah.number}` : null;
};

// ── The days of the week ─────────────────────────────────────────────────────
// JavaScript's day numbers in the order the reader's week runs: from Saturday in
// Arabic, from Monday in English.
export const weekOrder = (isArabic) => (isArabic ? [6, 0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 0]);

// Days until the last page, new pages being learned on the working days only.
export const daysToFinish = ({ remaining, pagesPerDay, offDays }) => {
  const perDay = pagesPerDay * ((7 - offDays.length) / 7);
  return remaining > 0 && perDay > 0 ? Math.ceil(remaining / perDay) : 0;
};

// A number of days in the unit people would say it in: { value, unit }, where
// `unit` ends a key under `plan.time.` ('days' | 'weeks' | 'months' | 'years').
export const inWords = (days) => {
  if (!(days > 0)) return null;
  if (days < 14) return { value: days, unit: 'days' };
  if (days < 60) return { value: Math.round(days / 7), unit: 'weeks' };
  if (days < 365) return { value: Math.round(days / 30.4), unit: 'months' };
  return { value: parseFloat((days / 365).toFixed(1)), unit: 'years' };
};
