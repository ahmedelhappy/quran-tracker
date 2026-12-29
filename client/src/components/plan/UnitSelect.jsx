import { useTranslation } from 'react-i18next';
import { SURAH_PAGES } from '../../data/surahPages';
import { JUZ_RANGES } from '../../data/juzRanges';
import { useFmtNum } from '../../hooks/useFmtNum';
import { selectCls } from '../ui/styles';

// A Juz or a surah out of one list, in the platform's own picker: a wheel on a
// phone, a list you can type into on a computer. Values are planOptions' ("juz-2",
// "surah-18"). `leading` are options before them all ([{ value, label }]), and
// `has(start, end)` can leave out units (those with nothing memorized).
export default function UnitSelect({ id, value, onChange, leading = [], has = () => true, ...rest }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const isArabic = i18n.language === 'ar';
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={selectCls} {...rest}>
      {leading.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      <optgroup label={t('plan.unitJuz')}>
        {JUZ_RANGES.filter((j) => has(j.start, j.end)).map((j) => (
          <option key={j.juz} value={`juz-${j.juz}`}>{t('common.juzN', { n: j.juz })}</option>
        ))}
      </optgroup>
      <optgroup label={t('plan.unitSurah')}>
        {SURAH_PAGES.filter((s) => has(s.start, s.end)).map((s) => (
          <option key={s.number} value={`surah-${s.number}`}>{fmtNum(s.number)}. {isArabic ? s.arabic : s.name}</option>
        ))}
      </optgroup>
    </select>
  );
}
