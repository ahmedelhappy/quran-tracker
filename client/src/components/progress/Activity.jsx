import { lazy, Suspense, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { runningTotal } from '../../utils/activity';
import ErrorBoundary from '../ErrorBoundary';
import Card from '../ui/Card';
import Segmented from '../ui/Segmented';
import Skeleton from '../ui/Skeleton';
import Calendar from './Calendar';

// recharts is most of this page's code; the chart arrives when asked for (M-09).
const MemorizationChart = lazy(() => import('./MemorizationChart'));

const VIEWS = [{ value: 'days', labelKey: 'progress.byDay' }, { value: 'total', labelKey: 'progress.inTotal' }];

// All of them added up, as a line. Its own boundary: a chart that cannot load (its chunk failed) leaves the rest of
// the page standing, with a note in its place.
function Total({ data }) {
  const { t } = useTranslation();
  return (
    <ErrorBoundary fallback={<p className="h-52 flex items-center justify-center px-4 text-center text-sm text-muted">{t('progress.chartUnavailable')}</p>}>
      <Suspense fallback={<Skeleton className="h-52 w-full" />}>
        <MemorizationChart data={data} />
      </Suspense>
    </ErrorBoundary>
  );
}

// When the pages came: a square a day, or added up as a line. The line is offered once there are two days to join.
export default function Activity({ isLoading, byDate = {} }) {
  const { t } = useTranslation();
  const [view, setView] = useState('days');
  const total = useMemo(() => runningTotal(byDate), [byDate]);
  const hasLine = total.length > 0;
  const body = () => {
    if (isLoading) return <Skeleton className="h-40 w-full" />;
    return view === 'total' && hasLine ? <Total data={total} /> : <Calendar byDate={byDate} />;
  };
  return (
    <Card
      title={t('progress.newPages')}
      hint={t('progress.newPagesHint')}
      action={hasLine && (
        <Segmented
          size="sm"
          label={t('progress.newPages')}
          value={view}
          onChange={setView}
          options={VIEWS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }))}
        />
      )}
    >
      {body()}
    </Card>
  );
}
