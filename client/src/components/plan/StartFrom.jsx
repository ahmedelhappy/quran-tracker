import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { optionForPage, startPageOf } from '../../utils/planOptions';
import ChoiceList from '../ui/ChoiceList';
import UnitSelect from './UnitSelect';

const WAYS = ['fromStart', 'fromEnd', 'custom'];

// Where new pages come from: the front of the mushaf, the short surahs at its
// end, or a Juz or surah of the reader's choice. `direction` and `startPage` are
// the two fields the plan keeps; a start page means "custom" and always goes
// forward.
export default function StartFrom({ direction, startPage, onChange }) {
  const { t } = useTranslation();
  const id = useId();
  const way = startPage != null ? 'custom' : direction;
  // Several surahs can share a page, so the option picked is remembered by name.
  const [picked, setPicked] = useState(null);
  const option = picked && startPageOf(picked) === startPage ? picked : optionForPage(startPage) ?? 'juz-1';

  const pickUnit = (unit) => {
    setPicked(unit);
    onChange({ direction: 'fromStart', startPage: startPageOf(unit) });
  };
  const choose = (next) => {
    if (next === 'custom') pickUnit('juz-1');
    else onChange({ direction: next, startPage: null });
  };

  return (
    <div>
      <ChoiceList
        name={`${id}-start`}
        label={t('plan.startTitle')}
        value={way}
        onChange={choose}
        options={WAYS.map((w) => ({ value: w, label: t(`plan.start.${w}`), description: t(`plan.startText.${w}`) }))}
      />
      {way === 'custom' && (
        <div className="mt-3">
          <label htmlFor={`${id}-unit`} className="block mb-1.5 text-sm font-medium text-ink">{t('plan.startUnit')}</label>
          <UnitSelect id={`${id}-unit`} value={option} onChange={pickUnit} />
        </div>
      )}
    </div>
  );
}
