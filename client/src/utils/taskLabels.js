import { SURAH_BY_NUMBER } from '../data/surahPages';
import { joinParts, toArabicDigits } from './formatNumber';

// What a page of the plan holds, in words: its surahs and, of one that is only partly on it, the verses. `page` is
// the server's: { surahs: [{ number, name, nameArabic }], firstVerseKey, lastVerseKey }, and on a half-page plan
// `segment`: { fromVerseKey, toVerseKey, half }.

export const hasSeveralSurahs = ({ surahs }) => surahs.length > 1;

export const surahNamesOf = ({ surahs }, isArabic) =>
  joinParts(surahs.map(({ name, nameArabic }) => (isArabic && nameArabic) || name), isArabic);

const parseKey = (verseKey) => {
  if (!verseKey) return null;
  const [surah, ayah] = verseKey.split(':').map(Number);
  return { surah, ayah };
};

// "187–190" keeps its order inside Arabic text too: isolated (LRI … PDI), or it could be drawn as "190–187".
const rangeText = (from, to, isArabic) => {
  const text = `${from}–${to}`;
  return `\u2066${isArabic ? toArabicDigits(text) : text}\u2069`;
};
const versesText = (from, to, isArabic, t) => (from === to
  ? t('dashboard.verseSingle', { verse: from })
  : t('dashboard.versesRange', { range: rangeText(from, to, isArabic) }));

// The verses of the one surah on a page; null when all of the surah is on it.
const versesOnPage = ({ surahs: [{ number }], firstVerseKey, lastVerseKey }, isArabic, t) => {
  const [first, last] = [parseKey(firstVerseKey), parseKey(lastVerseKey)];
  if (!first || !last) return null;
  const isWhole = first.ayah === 1 && last.ayah === SURAH_BY_NUMBER[number]?.ayahs;
  return isWhole ? null : versesText(first.ayah, last.ayah, isArabic, t);
};

// "First half · verses 1–4", for the half page that a half-page plan asks for.
export const segmentText = (segment, isArabic, t) => {
  const [from, to] = [parseKey(segment?.fromVerseKey), parseKey(segment?.toVerseKey)];
  if (!from || !to) return null;
  const half = t(segment.half === 2 ? 'dashboard.secondHalf' : 'dashboard.firstHalf');
  // By their addresses on the rare page whose half runs from one surah into the next.
  const verses = from.surah === to.surah
    ? versesText(from.ayah, to.ayah, isArabic, t)
    : rangeText(segment.fromVerseKey, segment.toVerseKey, isArabic);
  return joinParts([half, verses], isArabic);
};

// What stands beside a task's page number. A half page says which half, which the surah's name alone would not; a
// new page its surah with the verses; a review its surah. On a page of several surahs nothing: the number says
// where it is, and three names are only noise.
export const taskDetail = (task, isArabic, t) => {
  const isNew = task.type === 'new';
  const half = isNew ? segmentText(task.segment, isArabic, t) : null;
  if (hasSeveralSurahs(task)) return half ?? '';
  const surah = surahNamesOf(task, isArabic);
  if (half) return joinParts([surah, half], isArabic);
  return isNew ? joinParts([surah, versesOnPage(task, isArabic, t)], isArabic) : surah;
};
