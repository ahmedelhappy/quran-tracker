import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiAward } from 'react-icons/fi';
import ErrorNotice from '../components/ErrorNotice';
import JoinCard from '../components/leaderboard/JoinCard';
import Ranking from '../components/leaderboard/Ranking';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import PageHeader from '../components/ui/PageHeader';
import PageShell from '../components/ui/PageShell';
import Segmented from '../components/ui/Segmented';
import Skeleton from '../components/ui/Skeleton';
import { useAuth } from '../hooks/useAuth';
import { useLoad } from '../hooks/useLoad';
import { leaderboardAPI } from '../services/api';

export default function Leaderboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [period, setPeriod] = useState('all');
  const read = useCallback(() => leaderboardAPI.get(period).then((res) => res.data.data), [period]);
  const { data: board, isLoading, failure, reload } = useLoad(read, 'leaderboard');
  const isWeek = period === 'week';
  const isEmpty = !board?.entries?.length;
  const isOnIt = !!user?.leaderboardOptIn;

  return (
    <PageShell width="max-w-3xl">
      <PageHeader title={t('leaderboard.title')}>
        <Segmented
          label={t('leaderboard.period')}
          value={period}
          onChange={setPeriod}
          options={[{ value: 'all', label: t('leaderboard.allTime') }, { value: 'week', label: t('leaderboard.thisWeek') }]}
        />
      </PageHeader>

      {!isOnIt && <JoinCard onJoined={reload} />}

      {failure ? <ErrorNotice onRetry={reload} message={failure === 'content' ? t('common.loadFailedContent') : undefined} /> : (
        <Card padded={false} className="overflow-hidden">
          {isLoading && (
            <div className="p-4 sm:p-6 space-y-3">{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          )}
          {!isLoading && isEmpty && (
            <EmptyState
              icon={FiAward}
              title={t(isWeek ? 'leaderboard.emptyWeek' : 'leaderboard.empty')}
              text={t('leaderboard.emptyHint')}
            />
          )}
          {!isLoading && !isEmpty && <Ranking board={board} isWeek={isWeek} />}
        </Card>
      )}

      {!isLoading && !failure && isOnIt && !board.me && !isEmpty && (
        <p className="mt-4 text-center text-sm text-muted">{t('leaderboard.notRankedYet')}</p>
      )}
    </PageShell>
  );
}
