import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UNITS } from '../../utils/planOptions';
import UnitSelect from '../plan/UnitSelect';

// Where the review cycle starts: with the page reviewed longest ago (`page` null), or with a Juz or
// surah, at its first memorized page. Only units with one are offered.
export default function CycleStart({ id, page, memorizedPages, onChange }) {
  const { t } = useTranslation();
  const memorized = useMemo(() => new Set(memorizedPages), [memorizedPages]);
  const firstOf = (start, end) => {
    for (let p = start; p <= end; p++) if (memorized.has(p)) return p;
    return null;
  };
  // Two units can begin on the same page, so the one picked is remembered by name; a page that begins
  // none (set some other way) gets an option of its own.
  const [picked, setPicked] = useState(null);
  const names = page == null ? ['auto'] : UNITS.filter(({ start, end }) => firstOf(start, end) === page).map(({ value }) => value);
  const shown = names.includes(picked) ? picked : names[0] ?? 'page';

  const pick = (value) => {
    setPicked(value);
    if (value === 'auto') { onChange(null); return; }
    const unit = UNITS.find((u) => u.value === value);
    onChange(unit ? firstOf(unit.start, unit.end) : page);
  };
  return (
    <UnitSelect
      id={id}
      aria-describedby={`${id}-hint`}
      value={shown}
      onChange={pick}
      has={(start, end) => firstOf(start, end) !== null}
      leading={[
        { value: 'auto', label: t('settings.cycleStartNone') },
        ...(shown === 'page' ? [{ value: 'page', label: t('dashboard.fmtPage', { num: page }) }] : []),
      ]}
    />
  );
}
