import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SURAH_PAGES } from '../../data/surahPages';
import { joinParts, partSeparator } from '../../utils/formatNumber';
import { ordOfKey, verseOfOrd } from '../../utils/verseIndex';
import { useFmtNum } from '../useFmtNum';

// What the reader calls surahs, verses, runs of verses and pages, in the interface's language.
export function useVerseNames() {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const isArabic = i18n.language === 'ar';
  return useMemo(() => {
    const line = (...parts) => joinParts(parts, isArabic);
    const surah = (number) => {
      const s = SURAH_PAGES.find((x) => x.number === number);
      return (isArabic ? s?.arabic : s?.name) ?? '';
    };
    const verseNumber = (number) => t('library.verseLabel', { n: fmtNum(number) });
    // "Al-Baqarah · Verse 255", for any verse of the Quran.
    const verse = ({ surahNumber, ayahNumber }) => line(surah(surahNumber), verseNumber(ayahNumber));
    const ord = (number) => (verseOfOrd(number) ? verse(verseOfOrd(number)) : '');
    const pageNumber = (page) => t('library.pageInfoLabel', { n: fmtNum(page) });
    const surahsOfPage = (page) =>
      line(...SURAH_PAGES.filter((s) => s.start <= page && page <= s.end).map((s) => surah(s.number)));
    return {
      isArabic,
      separator: partSeparator(isArabic),
      surah,
      verse,
      ord,
      ofKey: (verseKey) => ord(ordOfKey(verseKey)),
      // How a verse is announced to a screen reader.
      spoken: (v) => t('library.verseAria', { surah: surah(v.surahNumber), ayah: fmtNum(v.ayahNumber) }),
      verses: (count) => t('library.span.verses', { count, n: fmtNum(count) }),
      // "Ya-Sin 41–46", or "Ya-Sin 83 – As-Saffat 3" across surahs.
      span: ({ startOrd, endOrd }) => {
        const [a, b] = [verseOfOrd(startOrd), verseOfOrd(endOrd)];
        const from = `${surah(a.surahNumber)} ${fmtNum(a.ayahNumber)}`;
        return a.surahNumber === b.surahNumber
          ? `${from}–${fmtNum(b.ayahNumber)}`
          : `${from} – ${surah(b.surahNumber)} ${fmtNum(b.ayahNumber)}`;
      },
      // Every surah on a page, in reading order: the short ones near the end share one.
      surahsOf: (verses) => line(...new Set(verses.map((v) => surah(v.surahNumber)))),
      surahsOfPage,
      // An item of the hard list: the page, and the verse or its surahs.
      hardItem: ({ pageNumber: page, verseKey }) => {
        if (!verseKey) return line(pageNumber(page), surahsOfPage(page) || t('library.annotations.wholePage'));
        const [surahNumber, ayahNumber] = verseKey.split(':').map(Number);
        return line(pageNumber(page), `${surah(surahNumber)} ${verseNumber(ayahNumber)}`);
      },
    };
  }, [t, fmtNum, isArabic]);
}
