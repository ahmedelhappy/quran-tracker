import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useFmtNum } from '../../hooks/useFmtNum';
import { DAY_MS } from '../../utils/dates';
import { intlLocale } from '../../utils/intlLocale';

// "Pages memorized in all" as a line over time. It is the only thing in the app
// drawn with recharts, which is most of the Progress chunk's weight, so it is
// loaded lazily (M-09); its place holds the same height until then.
//
// Colours are the theme's own names, so the chart follows light and dark by
// itself. Time runs the way the reader reads: from the right in Arabic.
const CHART_HEIGHT = 208;
const TICK = { fontSize: 12, fill: 'var(--color-muted)' };

export default function MemorizationChart({ data }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const isArabic = i18n.language === 'ar';
  const date = useMemo(() => {
    const locale = intlLocale(isArabic);
    const make = (options) => {
      const format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
      return (time) => format.format(new Date(time));
    };
    return { short: make({ day: 'numeric', month: 'short' }), long: make({ day: 'numeric', month: 'long', year: 'numeric' }) };
  }, [isArabic]);

  // Whole days, evenly apart from the first to the last.
  const [from, to] = [data[0].time, data.at(-1).time];
  const steps = Math.min(4, Math.round((to - from) / DAY_MS));
  const ticks = Array.from({ length: steps + 1 }, (_, i) => from + Math.round((to - from) / DAY_MS * i / steps) * DAY_MS);
  // A close fit, so slow progress on top of a large total still shows as a slope.
  const low = Math.max(0, Math.floor((data[0].pages - 5) / 10) * 10);

  return (
    <>
      {/* The line is a picture; the same numbers as a table are what a screen
          reader reads instead (M-12). The hidden box is around the table: a table
          does not shrink to one pixel itself, and used to stretch the page by an
          empty strip below its footer. */}
      <div className="sr-only">
        <table>
          <caption>{t('progress.chartTableCaption')}</caption>
          <thead>
            <tr><th scope="col">{t('progress.chartTableDate')}</th><th scope="col">{t('progress.memorized')}</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.time}><td>{date.long(d.time)}</td><td>{t('progress.pagesCount', { count: d.pages })}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <div aria-hidden="true" dir="ltr">
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <LineChart data={data} margin={{ left: 0, right: 12, top: 8, bottom: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis
              dataKey="time" type="number" scale="time" domain={[from, to]} ticks={ticks} tickFormatter={date.short}
              reversed={isArabic} minTickGap={20} interval="preserveStartEnd" tick={TICK} tickMargin={8} axisLine={false} tickLine={false}
            />
            <YAxis
              domain={[low, 'auto']} allowDecimals={false} orientation={isArabic ? 'right' : 'left'}
              tick={TICK} tickFormatter={fmtNum} axisLine={false} tickLine={false} width={36}
            />
            <Tooltip
              cursor={{ stroke: 'var(--color-line-strong)', strokeWidth: 1 }}
              contentStyle={{
                background: 'var(--color-surface)', border: '1px solid var(--color-line)', borderRadius: 12,
                boxShadow: 'var(--shadow-float)', fontSize: 13, direction: isArabic ? 'rtl' : 'ltr',
              }}
              labelStyle={{ color: 'var(--color-muted)' }}
              itemStyle={{ color: 'var(--color-ink)', fontWeight: 600 }}
              separator=""
              labelFormatter={date.long}
              formatter={(pages) => [t('progress.pagesCount', { count: pages }), '']}
            />
            <Line
              type="monotone" dataKey="pages" stroke="var(--color-brand-ink)" strokeWidth={2} strokeLinecap="round"
              dot={false} activeDot={{ r: 5, fill: 'var(--color-brand-ink)', stroke: 'var(--color-surface)', strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
