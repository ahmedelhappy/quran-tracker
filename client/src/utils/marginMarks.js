// The small ornaments in the outer margin of the printed page: a star (۞) where a Juz, a Hizb or a
// quarter of one begins, and a sajda medallion (۩) beside a verse of prostration (pure functions, over
// the verses as services/mushaf gives them).
import { toArabicDigits } from './formatNumber';

const QUARTERS_PER_HIZB = 4;
const HIZBS_PER_JUZ = 2;
// By the quarter's place within its Hizb; 0 is where the whole Hizb begins.
const QUARTER_LABELS = ['', 'ربع الحزب', 'نصف الحزب', 'ثلاثة أرباع الحزب'];

const linesOn = (verse, page) => verse.words.filter((word) => word.page === page).map(({ lineNumber }) => lineNumber);

// What begins with quarter `rub` (1 to 240). The labels stay Arabic in both languages: it is the mushaf,
// like the print. A quarter names the Hizb it belongs to ("ربع الحزب ٧"), as the print does, worked out
// from its own number: the verse's `hizb` is still the one before at a quarter.
const boundary = (rub) => {
  const quarter = (rub - 1) % QUARTERS_PER_HIZB;
  const hizb = Math.ceil(rub / QUARTERS_PER_HIZB);
  if (quarter > 0) return { kind: 'rub', label: `${QUARTER_LABELS[quarter]} ${toArabicDigits(hizb)}`, name: `quarter${quarter}`, n: hizb };
  if (hizb % HIZBS_PER_JUZ === 0) return { kind: 'hizb', label: `الحزب ${toArabicDigits(hizb)}`, name: 'hizb', n: hizb };
  const juz = Math.ceil(hizb / HIZBS_PER_JUZ);
  return { kind: 'juz', label: `الجزء ${toArabicDigits(juz)}`, name: 'juz', n: juz };
};

// The page's marks: { key, line, kind, label, name, n, place, count }. `name` and `n` say it in the
// interface's words (library.marks.*), and `place` of `count` keeps marks on one line apart.
//
// A quarter begins at a verse whose number is greater than that of the verse before it: on this page, or
// for the first verse the last one of the previous page (`rubBefore`, null if unknown).
export const marginMarks = ({ page, verses }, rubBefore) => {
  const marks = [];
  verses.forEach((verse, i) => {
    const before = i === 0 ? rubBefore : verses[i - 1].rubElHizb;
    const [line] = linesOn(verse, page);
    if (line === undefined || before == null || !(verse.rubElHizb > before)) return;
    const begins = boundary(verse.rubElHizb);
    marks.push({ key: `${begins.kind}-${verse.verseKey}`, line, ...begins });
  });
  // Beside the verse's last word on the page: the word of the sajda is at or near its end, and already
  // carries the print's overline.
  verses.filter(({ sajdah }) => sajdah != null).forEach((verse) => {
    const line = linesOn(verse, page).at(-1);
    if (line !== undefined) marks.push({ key: `sajda-${verse.verseKey}`, line, kind: 'sajda', label: null, name: 'sajda' });
  });
  return marks.map((mark) => {
    const onLine = marks.filter(({ line }) => line === mark.line);
    return { ...mark, place: onLine.indexOf(mark), count: onLine.length };
  });
};
