import { PAGE_FIRST_AYAH } from '../data/pageAyahStarts';
import { surahName } from '../data/surahPages';
import { toArabicDigits } from './formatNumber';
import { intlLocale } from './intlLocale';
import { recentKeyOf } from './recentPages';
import { verseOfOrd } from './verseIndex';

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;
const UNITS = [['week', WEEK], ['day', DAY], ['hour', HOUR], ['minute', MINUTE]];

const dateText = (at, now, isArabic) => {
  const isThisYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  const options = { day: 'numeric', month: 'short', ...(!isThisYear && { year: 'numeric' }) };
  return new Intl.DateTimeFormat(intlLocale(isArabic), options).format(at);
};

// Coarse on purpose: "just now", then minutes, hours, days and weeks, then the date.
const agoText = (at, now, { t, isArabic }) => {
  const ago = Math.max(0, now - at);
  if (ago < MINUTE) return t('library.recent.ago.now');
  if (ago >= 5 * WEEK) return dateText(at, now, isArabic);
  const [unit, length] = UNITS.find(([, ms]) => ago >= ms);
  const n = Math.floor(ago / length);
  return t(`library.recent.ago.${unit}`, { count: n, n });
};

// How a recently read page is shown in a list: "Page 291" / "صفحة ٢٩١" (or the two pages of a spread), the surah it opens
// with, which is what a reader knows it by, and how long ago it was read.
export const describeRecent = (entry, now, { t, isArabic }) => {
  const [a, b] = entry.pages;
  const pages = entry.pages.join('–');
  return {
    entry,
    key: recentKeyOf(entry),
    short: isArabic ? toArabicDigits(pages) : pages,
    label: b ? t('library.recent.pages', { a, b }) : t('library.recent.page', { n: a }),
    surah: surahName(verseOfOrd(PAGE_FIRST_AYAH[a - 1]).surahNumber, isArabic),
    ago: agoText(entry.at, now, { t, isArabic }),
  };
};
