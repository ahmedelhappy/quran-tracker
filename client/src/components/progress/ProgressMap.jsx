import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useKeptState } from '../../hooks/useKeptState';
import { JUZ_RANGES } from '../../data/juzRanges';
import { SURAH_PAGES } from '../../data/surahPages';
import { coverageFromProgress, pageOrdRange, pagesCovered, percent, shareOf, surahOrdRange } from '../../utils/unitRanges';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Segmented from '../ui/Segmented';
import Skeleton from '../ui/Skeleton';

// The three looks a unit can have, the same as in the editor's picker.
const LOOK = {
  all: 'bg-brand border-brand text-white hover:bg-brand-hover',
  part: 'bg-review-soft border-review-line text-review-ink hover:border-review',
  none: 'bg-surface border-line text-muted hover:bg-subtle',
};
const lookOf = (share) => (share >= 1 ? 'all' : share > 0 ? 'part' : 'none');

const JUZ_GRID = 'grid gap-2 grid-cols-5 min-[360px]:grid-cols-6 sm:grid-cols-10';

// What is memorized and what is not, by Juz, surah or page. Every piece opens its
// place in the mushaf; changing what counts as memorized is the editor's work.
export default function ProgressMap({ loading, memorizedPages = [], partialPages = [], onEdit, canEdit }) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const fmtNum = useFmtNum();
  // Back from the page a piece opened: the same view, as far down as it was.
  const [view, setView] = useKeptState('map', 'juz');
  const [allSurahs, setAllSurahs] = useKeptState('all-surahs', false);
  // Counted in VERSES: a surah's first and last pages usually hold a neighbour's
  // verses too, so "every page touched" called a surah finished when only its
  // neighbour's half of the shared page was memorized (M-13).
  const coverage = useMemo(() => coverageFromProgress(memorizedPages, partialPages), [memorizedPages, partialPages]);

  const nameOf = (unit, share) => (
    share >= 1 ? t('progress.tileAll', { unit })
      : share > 0 ? t('onboarding.tilePartial', { unit, pct: percent(share) })
        : t('progress.tileNone', { unit }));

  const juz = JUZ_RANGES.map(({ juz: n, start, end }) => {
    const pages = Array.from({ length: end - start + 1 }, (_, i) => ({ page: start + i, share: shareOf(coverage, pageOrdRange(start + i)) }));
    return { n, start, pages, share: pages.every((p) => p.share === 1) ? 1 : Math.min(0.999, pagesCovered(coverage, start, end) / pages.length) };
  });
  const surahs = SURAH_PAGES.map((s) => ({ ...s, share: shareOf(coverage, surahOrdRange(s.number)) }));
  const started = surahs.filter((s) => s.share > 0);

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
        options={[
          { value: 'juz', label: t('progress.byJuz') },
          { value: 'surah', label: t('progress.bySurah') },
          { value: 'page', label: t('progress.byPage') },
        ]}
      />
      {loading ? (
        <div className={JUZ_GRID}>{JUZ_RANGES.map(({ juz: n }) => <Skeleton key={n} className="aspect-square" />)}</div>
      ) : (
        <>
          {view === 'juz' && (
            <ul className={JUZ_GRID}>
              {juz.map(({ n, start, share }) => (
                <li key={n}>
                  <Link
                    to={`/library?page=${start}`}
                    aria-label={nameOf(t('common.juzN', { n }), share)}
                    className={`forced-color-adjust-none aspect-square rounded-xl border flex flex-col items-center justify-center gap-0.5 text-sm font-semibold tabular-nums transition-colors ${LOOK[lookOf(share)]}`}
                  >
                    <span>{fmtNum(n)}</span>
                    {lookOf(share) === 'part' && <>{' '}<span className="text-xs leading-none font-medium" aria-hidden="true">{t('common.percent', { n: percent(share) })}</span></>}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {view === 'surah' && (
            <>
              {started.length === 0 && !allSurahs && <p className="py-4 text-sm text-muted">{t('progress.surahsNone')}</p>}
              <ul className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                {(allSurahs ? surahs : started).map(({ number, name, arabic, start, share }) => (
                  <li key={number}>
                    <Link
                      to={`/library?page=${start}`}
                      aria-label={nameOf(`${fmtNum(number)} ${isArabic ? arabic : name}`, share)}
                      className={`forced-color-adjust-none min-h-11 h-full px-3 py-2 rounded-xl border flex items-center gap-2 transition-colors ${LOOK[lookOf(share)]}`}
                    >
                      <span className="w-6 shrink-0 text-caption tabular-nums">{fmtNum(number)}</span>{' '}
                      <span className="grow min-w-0 text-sm font-medium leading-tight wrap-break-word">{isArabic ? arabic : name}</span>
                      {lookOf(share) === 'part' && <>{' '}<span className="text-xs font-medium tabular-nums" aria-hidden="true">{t('common.percent', { n: percent(share) })}</span></>}
                    </Link>
                  </li>
                ))}
              </ul>
              <Button variant="ghost" size="sm" className="mt-2 -ms-3" onClick={() => setAllSurahs((v) => !v)}>
                {t(allSurahs ? 'progress.showStarted' : 'progress.showAllSurahs')}
              </Button>
            </>
          )}

          {/* A line a Juz, a mark a page: too small to aim at one by one, so the line
              is what opens. */}
          {view === 'page' && (
            <ul className="grid sm:grid-cols-2 gap-x-8 gap-y-0.5">
              {juz.map(({ n, start, pages, share }) => (
                <li key={n}>
                  <Link
                    to={`/library?page=${start}`}
                    aria-label={nameOf(t('common.juzN', { n }), share)}
                    className="-mx-2 px-2 min-h-9 pointer-coarse:min-h-11 rounded-lg flex items-center gap-3 hover:bg-subtle"
                  >
                    <span className="w-14 shrink-0 text-sm text-ink-2 tabular-nums">{t('common.juzN', { n })}</span>
                    <span className="grow flex gap-[2px] forced-color-adjust-none" aria-hidden="true">
                      {pages.map(({ page, share: s }) => (
                        <span
                          key={page}
                          title={nameOf(t('dashboard.fmtPage', { num: page }), s)}
                          className={`h-4 grow rounded-[2px] ${s >= 1 ? 'bg-brand' : s > 0 ? 'bg-review' : 'bg-sunken'}`}
                        />
                      ))}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted">
        {[
          ['bg-brand', t('settings.legend.all')],
          [view === 'page' ? 'bg-review' : 'bg-review-soft border border-review-line', t('settings.legend.part')],
          [view === 'page' ? 'bg-sunken' : 'bg-surface border border-line-strong', t('progress.notYet')],
        ].map(([swatch, text]) => (
          <span key={text} className="inline-flex items-center gap-1.5">
            <span className={`w-3.5 h-3.5 rounded forced-color-adjust-none ${swatch}`} aria-hidden="true" />{text}
          </span>
        ))}
      </div>
    </Card>
  );
}
