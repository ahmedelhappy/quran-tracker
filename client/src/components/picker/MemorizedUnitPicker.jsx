import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useUnitSelection } from '../../hooks/useUnitSelection';
import { TOTAL_AYAHS } from '../../utils/verseIndex';
import Segmented from '../ui/Segmented';
import PageRanges from './PageRanges';
import { HizbGrid, JuzGrid, QuarterGrid, SurahGrid } from './UnitGrids';

// The most used first; Hizb and its quarters are for those who count that way.
const TABS = [
  { value: 'juz', labelKey: 'onboarding.byJuz' },
  { value: 'surah', labelKey: 'onboarding.bySurah' },
  { value: 'range', labelKey: 'onboarding.byRange' },
  { value: 'hizb', labelKey: 'onboarding.byHizb' },
  { value: 'rub', labelKey: 'onboarding.byQuarterHizb' },
];

// "Which parts have you memorized?": the selector shared by Onboarding and the progress editor of
// Settings and Progress. Its tabs are five views over one selection.
//
// The selection is VERSE ranges (global ayah numbers), owned by the parent: a Juz starts at the top of
// a page, but a Surah, Hizb or quarter-Hizb boundary falls mid-page and adjacent units SHARE that
// page, so rounding to pages spilled a selection into both neighbours.
//
//   coverage, setCoverage    the selection, as merged verse ranges, and its state setter
//   original                 the editor's: the coverage as loaded. With it the picker also shows what the
//                            change removes (red) and how much of a partly memorized unit is.
//   onRangeErrorsChange(hasErrors)   the Pages tab's rows became (in)valid
//
// The tab showing, the surah search and the rows are the picker's own state; remount it (a new `key`)
// to start them over.
export default function MemorizedUnitPicker({ coverage, setCoverage, original, onRangeErrorsChange }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState('juz');
  const selection = useUnitSelection({ coverage, setCoverage, original });
  return (
    <div>
      <Segmented
        full
        label={t('onboarding.selectMode')}
        value={tab}
        onChange={setTab}
        options={TABS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
        className="mb-4"
      />
      {tab === 'juz' && (
        <JuzGrid selection={selection} onSelectAll={(isAll) => setCoverage(isAll ? [{ from: 1, to: TOTAL_AYAHS }] : [])} />
      )}
      {tab === 'surah' && <SurahGrid selection={selection} />}
      {tab === 'range' && <PageRanges coverage={coverage} setCoverage={setCoverage} onErrorsChange={onRangeErrorsChange} />}
      {tab === 'hizb' && <HizbGrid selection={selection} />}
      {tab === 'rub' && <QuarterGrid selection={selection} />}
    </div>
  );
}
