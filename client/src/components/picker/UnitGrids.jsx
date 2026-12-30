import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiSearch } from 'react-icons/fi';
import { HIZB_RANGES, RUB_RANGES } from '../../data/hizbRanges';
import { JUZ_RANGES } from '../../data/juzRanges';
import { SURAH_PAGES, surahName } from '../../data/surahPages';
import { useFmtNum } from '../../hooks/useFmtNum';
import Button from '../ui/Button';
import { inputCls } from '../ui/styles';
import UnitTile from './UnitTile';

const JUZ = JUZ_RANGES.map(({ juz }) => juz);
const HIZB = HIZB_RANGES.map(({ hizb }) => hizb);
const RUB = RUB_RANGES.map(({ rub }) => rub);
const SURAHS = SURAH_PAGES.map(({ number }) => number);
const TILES = 'grid gap-2 grid-cols-5 min-[360px]:grid-cols-6 sm:grid-cols-10';
const SQUARE = 'aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 text-sm font-semibold tabular-nums';

// How many are selected, in the units of the tab that is showing, and the one shortcut a tab may have
// at the other end.
function Footer({ count, countKey, children }) {
  const { t } = useTranslation();
  return (
    <div className="mt-3 min-h-9 flex items-center justify-between gap-3">
      <p role="status" className="text-sm text-ink-2">{count > 0 ? t(countKey, { count }) : ''}</p>
      {children}
    </div>
  );
}

export function JuzGrid({ selection, onSelectAll }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const count = selection.fullCount('juz', JUZ);
  const isAll = count === JUZ.length;
  return (
    <>
      <div className={TILES}>
        {JUZ.map((n) => (
          <UnitTile key={n} selection={selection} kind="juz" n={n} name={t('common.juzN', { n })} className={SQUARE}>
            <span>{fmtNum(n)}</span>
          </UnitTile>
        ))}
      </div>
      <Footer count={count} countKey="onboarding.juzSelected">
        <Button variant="ghost" size="sm" className="-me-3" onClick={() => onSelectAll(!isAll)}>
          {isAll ? t('onboarding.deselectAll') : t('onboarding.selectAll')}
        </Button>
      </Footer>
    </>
  );
}

export function HizbGrid({ selection }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  return (
    <>
      <div className={TILES}>
        {HIZB.map((n) => (
          <UnitTile key={n} selection={selection} kind="hizb" n={n} name={t('common.hizbN', { n })} className={SQUARE}>
            <span>{fmtNum(n)}</span>
          </UnitTile>
        ))}
      </div>
      <Footer count={selection.fullCount('hizb', HIZB)} countKey="onboarding.hizbSelected" />
    </>
  );
}

// A Hizb to a row, its four quarters across: 240 loose tiles had to be read one number at a time to
// find one.
export function QuarterGrid({ selection }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  return (
    <>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
        {HIZB.map((hizb) => (
          <div key={hizb} className="flex items-center gap-2">
            <span className="w-16 shrink-0 text-sm text-ink-2">{t('common.hizbN', { n: hizb })}</span>
            <div className="grow grid grid-cols-4 gap-1.5">
              {RUB_RANGES.slice((hizb - 1) * 4, hizb * 4).map(({ rub, quarter }) => (
                <UnitTile
                  key={rub} selection={selection} kind="rub" n={rub} isRoomy={false}
                  name={t('onboarding.quarterHizbTooltip', { hizb, quarter })}
                  className="h-9 pointer-coarse:h-11 rounded-lg text-sm font-semibold tabular-nums"
                >
                  {fmtNum(quarter)}
                </UnitTile>
              ))}
            </div>
          </div>
        ))}
      </div>
      <Footer count={selection.fullCount('rub', RUB)} countKey="onboarding.quarterHizbSelected" />
    </>
  );
}

const matches = ({ name, arabic, number }, typed) => {
  const text = typed.trim();
  return name.toLowerCase().includes(text.toLowerCase()) || arabic.includes(text) || String(number).includes(text);
};

export function SurahGrid({ selection }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const [search, setSearch] = useState('');
  const found = SURAH_PAGES.filter((surah) => matches(surah, search));
  return (
    <>
      <div className="relative mb-3">
        <FiSearch className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
        <input
          type="search"
          aria-label={t('onboarding.surahSearchPlaceholder')}
          placeholder={t('onboarding.surahSearchPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${inputCls} ps-10`}
        />
      </div>
      <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">
        {found.map(({ number: n }) => {
          const name = surahName(n, i18n.language === 'ar');
          return (
            <UnitTile
              key={n} selection={selection} kind="surah" n={n} name={`${fmtNum(n)} ${name}`}
              className="min-h-11 px-3 py-2 rounded-xl flex items-center gap-2 text-start"
            >
              <span className="w-6 shrink-0 text-caption tabular-nums">{fmtNum(n)}</span>{' '}
              <span className="grow min-w-0 text-sm font-medium leading-tight wrap-break-word">{name}</span>
            </UnitTile>
          );
        })}
      </div>
      {found.length === 0 && <p className="py-6 text-center text-sm text-muted">{t('onboarding.surahNone')}</p>}
      <Footer count={selection.fullCount('surah', SURAHS)} countKey="onboarding.surahsSelected" />
    </>
  );
}
