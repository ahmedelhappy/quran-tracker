import { useTranslation } from 'react-i18next';
import { TOTAL_PAGES } from '../../data/quran';
import { SURAH_PAGES } from '../../data/surahPages';
import { useFmtNum } from '../../hooks/useFmtNum';
import { round1 } from '../../utils/formatNumber';
import { intlLocale } from '../../utils/intlLocale';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';
import Skeleton from '../ui/Skeleton';

// Line for line what comes, so that nothing under it moves.
const Loading = () => (
  <Card>
    <Skeleton className="h-9 w-48" />
    <Skeleton className="mt-4 h-3 w-full" />
    <Skeleton className="mt-5 h-11 w-full" />
    <Skeleton className="mt-4 h-5 w-56" />
  </Card>
);

// What the date of the last page rests on. The rest days are part of the pace: 2.5 pages on one day a week is 2.5
// a week, not 17.5, and a line that left them out made the date look wrong.
const paceNote = ({ remainingPages, finishOn, dailyPages, activeDaysPerWeek }, isPaused, t) => {
  if (remainingPages === 0) return t('progress.alreadyComplete');
  if (isPaused) return t('progress.paused');
  if (!finishOn) return null;
  return activeDaysPerWeek < 7
    ? t('progress.atPaceDays', { count: dailyPages, days: activeDaysPerWeek })
    : t('progress.atPace', { count: dailyPages });
};

function Figure({ label, value }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-caption leading-snug text-muted">{label}</dt>
      <dd className="text-lg leading-snug font-semibold text-ink tabular-nums">{value}</dd>
    </div>
  );
}

// The whole thing at a glance: the pages known out of all, the three figures people ask for next, and the pace that
// the last of them rests on. `estimate` is the server's, with `finishOn`, the date it comes to.
export default function Summary({ isLoading, total, percentage, juzComplete, surahsComplete, estimate = {}, isPaused }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  if (isLoading) return <Loading />;
  const { finishOn } = estimate;
  const hasFinish = !isPaused && estimate.remainingPages !== 0 && !!finishOn;
  const note = paceNote(estimate, isPaused, t);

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
        <Figure label={t('progress.juzDone')} value={t('progress.nOf', { n: juzComplete, total: 30 })} />
        <Figure label={t('progress.surahsDone')} value={t('progress.nOf', { n: surahsComplete, total: SURAH_PAGES.length })} />
        {hasFinish && (
          <Figure
            label={t('progress.finishAround')}
            value={new Intl.DateTimeFormat(intlLocale(i18n.language === 'ar'), { month: 'short', year: 'numeric' }).format(finishOn)}
          />
        )}
      </dl>
      {note && <p className="mt-4 text-caption text-muted">{note}</p>}
    </Card>
  );
}
