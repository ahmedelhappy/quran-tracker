import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import { BELOW_SM, useMediaQuery } from '../../hooks/useMediaQuery';
import { activityWeeks, hasEarlier, levelOf, monthColumns } from '../../utils/activity';
import { intlLocale } from '../../utils/intlLocale';
import { weekOrder } from '../../utils/planOptions';
import IconButton from '../ui/IconButton';

// One hue from the empty square's grey to the full green, in either theme.
const LEVELS = [0, 32, 56, 78, 100].map((share) => ({
  backgroundColor: `color-mix(in oklab, var(--color-brand-ink) ${share}%, var(--color-sunken))`,
}));

const at = (date) => new Date(`${date}T00:00:00Z`);

const useFormats = (isArabic) => useMemo(() => {
  const format = (options) => new Intl.DateTimeFormat(intlLocale(isArabic), { ...options, timeZone: 'UTC' });
  return {
    month: format({ month: 'short' }),
    day: format({ day: 'numeric', month: 'long' }),
    full: format({ day: 'numeric', month: 'long', year: 'numeric' }),
    span: format({ month: 'short', year: 'numeric' }),
  };
}, [isArabic]);

// The squares are colour alone, so the whole is one image named by a sentence (M-12).
const summaryOf = (days, format, t) => {
  const active = days.filter(({ count }) => count > 0);
  return t('progress.heatmapSummary', {
    from: format.full.format(at(days[0].date)),
    to: format.full.format(at(days.at(-1).date)),
    pages: t('progress.pagesCount', { count: active.reduce((sum, { count }) => sum + count, 0) }),
    days: t('progress.activeDays', { count: active.length }),
  });
};

function Square({ day, isPicked }) {
  if (!day) return <span />; // not come yet
  return (
    <span
      data-date={day.date}
      data-count={day.count}
      className={`forced-color-adjust-none aspect-square rounded-[3px] ${isPicked ? 'outline-2 outline-ink' : ''}`}
      style={LEVELS[levelOf(day.count)]}
    />
  );
}

function Legend() {
  const { t } = useTranslation();
  return (
    <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
      <span className="me-1">{t('progress.less')}</span>
      {LEVELS.map((style, i) => <span key={i} className="forced-color-adjust-none w-3 h-3 rounded-[3px]" style={style} />)}
      <span className="ms-1">{t('progress.more')}</span>
    </div>
  );
}

// A square a day, a column a week, some months at a time. `byDate`: { 'YYYY-MM-DD': pages }. A day pointed at or
// tapped is written out below.
export default function Calendar({ byDate }) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const format = useFormats(isArabic);
  const weekdays = weekOrder(isArabic);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState(null);
  // About eight months on a computer, four on a phone, where a square of the longer stretch would be too small to
  // tap.
  const isPhone = useMediaQuery(BELOW_SM);
  const options = { weekStart: weekdays[0], weeks: isPhone ? 17 : 34, page };
  const weeks = activityWeeks(byDate, options);
  const days = weeks.flat();
  const shown = days.filter(Boolean);
  const named = monthColumns(weeks);
  const canGoBack = hasEarlier(byDate, options);

  const pick = (e) => {
    const { date, count } = e.target.dataset;
    if (date) setPicked({ date, count: Number(count) });
  };
  const turn = (step) => { setPage(page + step); setPicked(null); };
  const columns = { gridTemplateColumns: `2.25rem repeat(${weeks.length}, minmax(0, 1fr))` };
  const [Earlier, Later] = isArabic ? [FiChevronRight, FiChevronLeft] : [FiChevronLeft, FiChevronRight];

  return (
    <div>
      <div role="img" aria-label={summaryOf(shown, format, t)}>
        <div className="grid gap-x-[3px] h-5 text-xs text-muted" style={columns} aria-hidden="true">
          <span />
          {weeks.map(([{ date }], i) => (
            <span key={date} className="whitespace-nowrap">{named.has(i) ? format.month.format(at(date)) : ''}</span>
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
          {weekdays.map((day, i) => (
            <span key={day} className="self-center text-xs leading-none text-muted" aria-hidden="true">{i % 2 === 0 && i < 6 ? t(`plan.day${day}`) : ''}</span>
          ))}
          {days.map((day, i) => <Square key={day?.date ?? `later-${i}`} day={day} isPicked={!!day && picked?.date === day.date} />)}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 min-h-9 text-caption text-muted">
        <div className="flex items-center gap-1">
          {(page > 0 || canGoBack) && (
            <>
              <IconButton size="sm" className="-ms-2" icon={Earlier} label={t('progress.earlier')} onClick={() => turn(1)} disabled={!canGoBack} />
              <IconButton size="sm" icon={Later} label={t('progress.later')} onClick={() => turn(-1)} disabled={page === 0} />
            </>
          )}
          <p role="status">
            {picked
              ? t('progress.dayPages', { date: format.day.format(at(picked.date)), pages: t('progress.pagesCount', { count: picked.count }) })
              : format.span.formatRange(at(shown[0].date), at(shown.at(-1).date))}
          </p>
        </div>
        <Legend />
      </div>
    </div>
  );
}
