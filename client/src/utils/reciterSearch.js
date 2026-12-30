import { getReciter, RECITERS, RECITER_STYLES } from '../data/reciters';

// The list of reciters, searched the way names are typed (pure functions).

// What people don't type is folded away: case, accents, hyphens and spaces ("al-afasy" finds "Alafasy"), and
// in Arabic the tashkeel, the tatweel and the forms of a letter, so that "عبدالباسط" finds "عبد الباسط" and
// "الشريم" finds "الشُّريم". (NFD takes a hamza or a madda off its letter, to go with the other marks.)
const LETTER = { 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه' };
const fold = (text) => text
  .normalize('NFD')
  .toLowerCase()
  .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
  .replace(/[ٱىة]/g, (letter) => LETTER[letter])
  .replace(/[^a-z0-9ء-ي]/g, '');

// The style can be searched for too, in both languages.
const STYLE_WORDS = { murattal: 'murattal مرتل', mujawwad: 'mujawwad مجود', muallim: 'muallim teaching معلم تعليمي' };
const SEARCHED = new Map(RECITERS.map(({ id, nameEn, nameAr, aka, style }) => [id, fold(`${nameEn} ${nameAr} ${aka} ${STYLE_WORDS[style]}`)]));

export const nameOfReciter = ({ nameAr, nameEn }, isArabic) => (isArabic ? nameAr : nameEn);

// Whether he is here in more than one style: then his name alone doesn't say which.
export const hasOtherStyles = ({ id, nameEn }) => RECITERS.some((other) => other.id !== id && other.nameEn === nameEn);

// [{ key, reciters, first }]: by style, those that match what was typed, in the order of their names. With
// nothing typed the ones used lately (`recents`, their ids) come first. `first` is where a group begins in the
// whole list, which the arrow keys walk.
export const reciterGroups = (query, { recents, isArabic }) => {
  const typed = fold(query);
  const byName = (a, b) => nameOfReciter(a, isArabic).localeCompare(nameOfReciter(b, isArabic), isArabic ? 'ar' : 'en');
  const byStyle = RECITER_STYLES.map((style) => ({
    key: style,
    reciters: RECITERS.filter((reciter) => reciter.style === style && SEARCHED.get(reciter.id).includes(typed)).sort(byName),
  }));
  const lately = { key: 'recent', reciters: recents.map(getReciter) };
  const groups = (typed ? byStyle : [lately, ...byStyle]).filter(({ reciters }) => reciters.length);
  const countBefore = (at) => groups.slice(0, at).reduce((sum, { reciters }) => sum + reciters.length, 0);
  return groups.map((group, i) => ({ ...group, first: countBefore(i) }));
};
