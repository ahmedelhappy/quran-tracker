import { useTranslation } from 'react-i18next';
import { SURAH_PAGES, surahName } from '../data/surahPages';
import { useFmtNum } from '../hooks/useFmtNum';

// The surahs as the <option>s of a select, "2. Al-Baqarah".
export default function SurahOptions() {
  const { i18n } = useTranslation();
  const fmtNum = useFmtNum();
  return SURAH_PAGES.map(({ number }) => (
    <option key={number} value={number}>{`${fmtNum(number)}. ${surahName(number, i18n.language === 'ar')}`}</option>
  ));
}
