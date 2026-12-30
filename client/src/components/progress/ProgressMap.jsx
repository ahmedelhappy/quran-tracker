import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { JUZ_RANGES } from '../../data/juzRanges';
import { SURAH_PAGES, surahName } from '../../data/surahPages';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useKeptState } from '../../hooks/useKeptState';
import { pageOrdRange, percent, shareOf, shareOfUnit, statusOfShare } from '../../utils/unitRanges';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Segmented from '../ui/Segmented';
import Skeleton from '../ui/Skeleton';

// The three looks a unit can have, the same as in the editor's picker, and in the page view.
const TILE_LOOK = {
  full: 'bg-brand border-brand text-white hover:bg-brand-hover',
  partial: 'bg-review-soft border-review-line text-review-ink hover:border-review',
  none: 'bg-surface border-line text-muted hover:bg-subtle',
};
const MARK_LOOK = { full: 'bg-brand', partial: 'bg-review', none: 'bg-sunken' };
const JUZ_GRID = 'grid gap-2 grid-cols-5 min-[360px]:grid-cols-6 sm:grid-cols-10';

// What a unit is called, with how much of it is memorized.
const useUnitNames = () => {
  const { t } = useTranslation();
  return (unit, share) => ({
    full: () => t('progress.tileAll', { unit }),
    partial: () => t('onboarding.tilePartial', { unit, pct: percent(share) }),
    none: () => t('progress.tileNone', { unit }),
  })[statusOfShare(share)]();
};

// A Juz or a surah: it opens its place in the mushaf.
function UnitLink({ page, name, share, className, children }) {
  const { t } = useTranslation();
  const nameOf = useUnitNames();
  const status = statusOfShare(share);
  return (
    <Link
      to={`/library?page=${page}`}
      aria-label={nameOf(name, share)}
      className={`forced-color-adjust-none border flex items-center transition-colors ${className} ${TILE_LOOK[status]}`}
    >
      {children}
      {status === 'partial' && (
        <>{' '}<span className="text-xs leading-none font-medium tabular-nums" aria-hidden="true">{t('common.percent', { n: percent(share) })}</span></>
      )}
    </Link>
  );
}

function JuzView({ coverage }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  return (
    <ul className={JUZ_GRID}>
      {JUZ_RANGES.map(({ juz: n, start }) => (
        <li key={n}>
          <UnitLink
            page={start} name={t('common.juzN', { n })} share={shareOfUnit(coverage, 'juz', n)}
            className="aspect-square rounded-xl flex-col justify-center gap-0.5 text-sm font-semibold tabular-nums"
          >
            <span>{fmtNum(n)}</span>
          </UnitLink>
        </li>
      ))}
    </ul>
  );
}

// The surahs begun, and all of them when asked. Counted in VERSES: a surah's first and last pages
// usually hold a neighbour's verses too, so "every page touched" called a surah finished when only its
// neighbour's half of the shared page was memorized (M-13).
function SurahView({ coverage }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const [isAll, setIsAll] = useKeptState('all-surahs', false);
  const surahs = SURAH_PAGES.map(({ number, start }) => ({ number, start, share: shareOfUnit(coverage, 'surah', number) }));
  const shown = isAll ? surahs : surahs.filter(({ share }) => share > 0);
  return (
    <>
      {shown.length === 0 && <p className="py-4 text-sm text-muted">{t('progress.surahsNone')}</p>}
      <ul className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map(({ number, start, share }) => {
          const name = surahName(number, i18n.language === 'ar');
          return (
            <li key={number}>
              <UnitLink page={start} name={`${fmtNum(number)} ${name}`} share={share} className="min-h-11 h-full px-3 py-2 rounded-xl gap-2">
                <span className="w-6 shrink-0 text-caption tabular-nums">{fmtNum(number)}</span>{' '}
                <span className="grow min-w-0 text-sm font-medium leading-tight wrap-break-word">{name}</span>
              </UnitLink>
            </li>
          );
        })}
      </ul>
      <Button variant="ghost" size="sm" className="mt-2 -ms-3" onClick={() => setIsAll((v) => !v)}>
        {t(isAll ? 'progress.showStarted' : 'progress.showAllSurahs')}
      </Button>
    </>
  );
}

// A line a Juz, a mark a page: too small to aim at one by one, so the line is what opens.
function PageView({ coverage }) {
  const { t } = useTranslation();
  const nameOf = useUnitNames();
  return (
    <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-0.5">
      {JUZ_RANGES.map(({ juz: n, start, end }) => (
        <li key={n}>
          <Link
            to={`/library?page=${start}`}
            aria-label={nameOf(t('common.juzN', { n }), shareOfUnit(coverage, 'juz', n))}
            className="-mx-2 px-2 min-h-9 pointer-coarse:min-h-11 rounded-lg flex items-center gap-3 hover:bg-subtle"
          >
            <span className="w-14 shrink-0 text-sm text-ink-2 tabular-nums">{t('common.juzN', { n })}</span>
            <span className="grow flex gap-[2px] forced-color-adjust-none" aria-hidden="true">
              {Array.from({ length: end - start + 1 }, (_, i) => start + i).map((page) => {
                const share = shareOf(coverage, pageOrdRange(page));
                return (
                  <span
                    key={page}
                    title={nameOf(t('dashboard.fmtPage', { num: page }), share)}
                    className={`h-4 grow rounded-[2px] ${MARK_LOOK[statusOfShare(share)]}`}
                  />
                );
              })}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Legend({ isPageView }) {
  const { t } = useTranslation();
  const swatches = [
    ['bg-brand', t('settings.legend.all')],
    [isPageView ? 'bg-review' : 'bg-review-soft border border-review-line', t('settings.legend.part')],
    [isPageView ? 'bg-sunken' : 'bg-surface border border-line-strong', t('progress.notYet')],
  ];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted">
      {swatches.map(([look, text]) => (
        <span key={text} className="inline-flex items-center gap-1.5">
          <span className={`w-3.5 h-3.5 rounded forced-color-adjust-none ${look}`} aria-hidden="true" />{text}
        </span>
      ))}
    </div>
  );
}

const VIEWS = [
  { value: 'juz', labelKey: 'progress.byJuz', View: JuzView },
  { value: 'surah', labelKey: 'progress.bySurah', View: SurahView },
  { value: 'page', labelKey: 'progress.byPage', View: PageView },
];

// What is memorized and what is not, by Juz, surah or page (`coverage`: merged verse ranges). Every
// piece opens its place in the mushaf; changing what counts as memorized is the editor's work.
export default function ProgressMap({ isLoading, coverage, onEdit, canEdit }) {
  const { t } = useTranslation();
  // Back from the page a piece opened: the same view, as far down as it was.
  const [view, setView] = useKeptState('map', 'juz');
  const { View } = VIEWS.find(({ value }) => value === view);
  return (
    <Card
      title={t('settings.priorMem')}
      hint={t('hints.juz')}
      action={<Button variant="secondary" size="sm" onClick={onEdit} disabled={!canEdit}>{t('settings.editProgress')}</Button>}
    >
      <Segmented
        full
        className="mb-4 sm:max-w-sm"
        label={t('progress.viewBy')}
        value={view}
        onChange={setView}
        options={VIEWS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
      />
      {isLoading
        ? <div className={JUZ_GRID}>{JUZ_RANGES.map(({ juz }) => <Skeleton key={juz} className="aspect-square" />)}</div>
        : <View coverage={coverage} />}
      <Legend isPageView={view === 'page'} />
    </Card>
  );
}
