import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { BELOW_SM, useMediaQuery } from '../../hooks/useMediaQuery';
import { activityWeeks, hasEarlier, levelOf, runningTotal } from '../../utils/activity';
import { intlLocale } from '../../utils/intlLocale';
import { weekOrder } from '../../utils/planOptions';
import ErrorBoundary from '../ErrorBoundary';
import Card from '../ui/Card';
import IconButton from '../ui/IconButton';
import Segmented from '../ui/Segmented';
import Skeleton from '../ui/Skeleton';

// recharts is most of this page's code; the chart arrives when asked for (M-09).
const MemorizationChart = lazy(() => import('../MemorizationChart'));

// One hue from the empty square's grey to the full green, in either theme.
const LEVELS = [0, 32, 56, 78, 100].map((share) => ({
  backgroundColor: `color-mix(in oklab, var(--color-brand-ink) ${share}%, var(--color-sunken))`,
}));

function Calendar({ byDate }) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const locale = intlLocale(isArabic);
  const days = weekOrder(isArabic);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState(null); // the day under the pointer, or tapped
  // About eight months on a computer, four on a phone, where a square of the longer
  // stretch would be too small to tap.
  const phone = useMediaQuery(BELOW_SM);
  const options = { weekStart: days[0], weeks: phone ? 17 : 34, page };
  const weeks = activityWeeks(byDate, options);
  const shown = weeks.flat().filter(Boolean);

  const format = useMemo(() => ({
    month: new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }),
    day: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
    full: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    span: new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric', timeZone: 'UTC' }),
  }), [locale]);
  const at = (date) => new Date(`${date}T00:00:00Z`);

  // A month is named over the first column that starts in it, unless the next name
  // would run into it.
  const months = weeks.map((week) => at(week[0].date).getUTCMonth());
  const starts = months.map((m, i) => (i === 0 || m !== months[i - 1] ? i : -1)).filter((i) => i >= 0);
  const named = new Set(starts.filter((i, n) => (starts[n + 1] ?? weeks.length) - i >= 3));

  // The squares are colour alone, so the whole is one image named by a sentence
  // (M-12), and a day pointed at or tapped is written out below it.
  const active = shown.filter((d) => d.count > 0);
  const summary = t('progress.heatmapSummary', {
    from: format.full.format(at(shown[0].date)),
    to: format.full.format(at(shown.at(-1).date)),
    pages: t('progress.pagesCount', { count: active.reduce((n, d) => n + d.count, 0) }),
    days: t('progress.activeDays', { count: active.length }),
  });
  const pick = (e) => {
    const { date, count } = e.target.dataset;
    if (date) setPicked({ date, count: Number(count) });
  };
  const turn = (step) => { setPage((p) => p + step); setPicked(null); };
  const columns = { gridTemplateColumns: `2.25rem repeat(${weeks.length}, minmax(0, 1fr))` };

  return (
    <div>
      <div role="img" aria-label={summary}>
        <div className="grid gap-x-[3px] h-5 text-xs text-muted" style={columns} aria-hidden="true">
          <span />
          {weeks.map((week, i) => (
            <span key={week[0].date} className="whitespace-nowrap">{named.has(i) ? format.month.format(at(week[0].date)) : ''}</span>
          ))}
        </div>
        <div
          className="grid grid-flow-col grid-rows-7 gap-[3px]"
          style={columns}
          onPointerOver={pick}
          onClick={pick}
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPicked(null); }}
        >
          {/* Every other day is named: seven would not fit beside squares this size. */}
          {days.map((d, i) => (
            <span key={d} className="self-center text-xs leading-none text-muted" aria-hidden="true">{i % 2 === 0 && i < 6 ? t(`plan.day${d}`) : ''}</span>
          ))}
          {weeks.flat().map((day, i) => (day
            ? <span key={day.date} data-date={day.date} data-count={day.count} className={`forced-color-adjust-none aspect-square rounded-[3px] ${picked?.date === day.date ? 'outline-2 outline-ink' : ''}`} style={LEVELS[levelOf(day.count)]} />
            : <span key={`later-${i}`} />))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 min-h-9 text-caption text-muted">
        <div className="flex items-center gap-1">
          {(page > 0 || hasEarlier(byDate, options)) && (
            <>
              <IconButton size="sm" className="-ms-2" icon={isArabic ? FiChevronRight : FiChevronLeft} label={t('progress.earlier')} onClick={() => turn(1)} disabled={!hasEarlier(byDate, options)} />
              <IconButton size="sm" icon={isArabic ? FiChevronLeft : FiChevronRight} label={t('progress.later')} onClick={() => turn(-1)} disabled={page === 0} />
            </>
          )}
          <p role="status">
            {picked
              ? t('progress.dayPages', { date: format.day.format(at(picked.date)), pages: t('progress.pagesCount', { count: picked.count }) })
              : format.span.formatRange(at(shown[0].date), at(shown.at(-1).date))}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
          <span className="me-1">{t('progress.less')}</span>
          {LEVELS.map((style, i) => <span key={i} className="forced-color-adjust-none w-3 h-3 rounded-[3px]" style={style} />)}
          <span className="ms-1">{t('progress.more')}</span>
        </div>
      </div>
    </div>
  );
}

// When the pages came: a square a day, or all of them added up as a line. The line
// is offered once there are two days to join.
export default function Activity({ loading, byDate = {} }) {
  const { t } = useTranslation();
  const [view, setView] = useState('days');
  const total = useMemo(() => runningTotal(byDate), [byDate]);
  const showLine = view === 'total' && total.length > 0;

  return (
    <Card
      title={t('progress.newPages')}
      hint={t('progress.newPagesHint')}
      action={total.length > 0 && (
        <Segmented
          size="sm"
          label={t('progress.newPages')}
          value={view}
          onChange={setView}
          options={[{ value: 'days', label: t('progress.byDay') }, { value: 'total', label: t('progress.inTotal') }]}
        />
      )}
    >
      {loading ? <Skeleton className="h-40 w-full" />
        : showLine ? (
          // Its own boundary: a chart that cannot load (its chunk failed) leaves
          // the rest of the page standing, with a note in its place.
          <ErrorBoundary fallback={<p className="h-52 flex items-center justify-center px-4 text-center text-sm text-muted">{t('progress.chartUnavailable')}</p>}>
            <Suspense fallback={<Skeleton className="h-52 w-full" />}>
              <MemorizationChart data={total} />
            </Suspense>
          </ErrorBoundary>
        ) : <Calendar byDate={byDate} />}
    </Card>
  );
}
