import { useTranslation } from 'react-i18next';
import { FiFlag } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { TOTAL_PAGES } from '../../data/quran';
import { useFmtNum } from '../../hooks/useFmtNum';
import { round1 } from '../../utils/formatNumber';
import InfoHint from '../InfoHint';
import Card from '../ui/Card';
import ProgressBar from '../ui/ProgressBar';
import Skeleton from '../ui/Skeleton';

// How far along the whole Quran is, in one card: pages, the Juz nearest to being
// finished, and the way to the verses marked hard. The full picture is on
// /progress. `total` is null until the plan has loaded, and when it could not.
export default function ProgressCard({ loading, total, juzList, hard, className = '' }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  // The plan's own error says what went wrong; a card of dashes would only repeat it.
  if (!loading && total == null) return null;
  // Nearest to finished, whichever end of the mushaf the reader started from.
  const nearest = juzList
    .filter((j) => !j.isComplete && Number(j.percentage) > 0)
    .sort((a, b) => Number(b.percentage) - Number(a.percentage))[0];
  const pct = nearest ? Math.floor(Number(nearest.percentage)) : 0;

  return (
    <Card
      title={t('dashboard.progressTitle')}
      action={<Link to="/progress" className="inline-flex items-center min-h-6 pointer-coarse:min-h-11 text-sm font-semibold text-brand-ink hover:underline underline-offset-4">{t('dashboard.seeProgress')}</Link>}
      className={className}
    >
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-2 w-full" />
          <Skeleton className="h-5 w-32" />
        </div>
      ) : (
        <>
          <p className="flex items-baseline gap-1.5">
            <span className="text-[1.75rem] leading-none font-semibold text-ink tabular-nums">{fmtNum(round1(total))}</span>
            <span className="text-sm text-muted">{t('dashboard.ofPages', { total: TOTAL_PAGES })}</span>
          </p>
          <ProgressBar className="h-2 mt-3" value={total} max={TOTAL_PAGES} label={t('dashboard.progressTitle')} />
          {nearest && (
            <p className="mt-3 flex items-center gap-1 text-sm text-ink-2">
              {t('dashboard.nearestJuz', { juz: nearest.juzNumber, pct })}
              <InfoHint text={t('hints.juz')} label={t('progress.juz')} />
            </p>
          )}
          {hard.count > 0 && (
            <Link
              to={`/library?page=${hard.firstPage}`}
              className={`${nearest ? 'mt-1' : 'mt-3'} inline-flex items-center gap-2 min-h-8 pointer-coarse:min-h-11 text-sm font-medium text-danger-ink hover:underline underline-offset-4`}
            >
              <FiFlag className="w-4 h-4" aria-hidden="true" />
              {t('dashboard.hardChip', { count: hard.count })}
            </Link>
          )}
        </>
      )}
    </Card>
  );
}
