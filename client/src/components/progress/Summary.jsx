import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';
import { TOTAL_PAGES } from '../../utils/planOptions';
import { round1 } from '../../utils/formatNumber';
import { intlLocale } from '../../utils/intlLocale';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';
import Skeleton from '../ui/Skeleton';

// The whole thing at a glance: pages known out of all, then the three figures
// people ask next, and the pace the last of them rests on. `estimate` is the
// server's, with `finishOn`, the date it comes to.
export default function Summary({ loading, total, percentage, juzComplete, surahsComplete, estimate, paused }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  if (loading) {
    // Line for line what comes, so nothing under it moves.
    return (
      <Card>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="mt-4 h-3 w-full" />
        <Skeleton className="mt-5 h-11 w-full" />
        <Skeleton className="mt-4 h-5 w-56" />
      </Card>
    );
  }
  const done = estimate?.remainingPages === 0;
  const finish = !done && !paused && estimate?.finishOn
    ? new Intl.DateTimeFormat(intlLocale(i18n.language === 'ar'), { month: 'short', year: 'numeric' }).format(estimate.finishOn)
    : null;
  const figures = [
    { label: t('progress.juzDone'), value: t('progress.nOf', { n: juzComplete, total: 30 }) },
    { label: t('progress.surahsDone'), value: t('progress.nOf', { n: surahsComplete, total: 114 }) },
    finish && { label: t('progress.finishAround'), value: finish },
  ].filter(Boolean);
  // The rest days are part of the pace: 2.5 pages on one day a week is 2.5 a week,
  // not 17.5, and a line that left them out made the finish date look wrong.
  const note = done ? t('progress.alreadyComplete')
    : paused ? t('progress.paused')
      : !finish ? null
        : estimate.activeDaysPerWeek < 7
          ? t('progress.atPaceDays', { count: estimate.dailyPages, days: estimate.activeDaysPerWeek })
          : t('progress.atPace', { count: estimate.dailyPages });

  return (
    <Card>
      <div className="flex items-baseline justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <span className="text-4xl leading-none font-semibold tracking-tight text-ink tabular-nums">{fmtNum(round1(total))}</span>
          <span className="text-base text-muted">{t('dashboard.ofPages', { total: TOTAL_PAGES })}</span>
        </p>
        <p className="text-base font-semibold text-brand-ink tabular-nums">{t('common.percent', { n: percentage })}</p>
      </div>
      <ProgressBar className="h-3 mt-4" value={total} max={TOTAL_PAGES} label={t('dashboard.progressTitle')} />
      <dl className="mt-5 grid grid-cols-3 gap-4">
        {figures.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-caption leading-snug text-muted">{label}</dt>
            <dd className="text-lg leading-snug font-semibold text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-4 text-caption text-muted">{note}</p>}
    </Card>
  );
}
