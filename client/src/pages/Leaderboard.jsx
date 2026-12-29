import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FiAward } from 'react-icons/fi';
import { authAPI, leaderboardAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useFmtNum } from '../hooks/useFmtNum';
import { useToast } from '../hooks/useToast';
import { apiErrorMessage } from '../utils/apiError';
import { reportLoadFailure } from '../utils/reportError';
import ErrorNotice from '../components/ErrorNotice';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Field from '../components/ui/Field';
import PageHeader from '../components/ui/PageHeader';
import PageShell from '../components/ui/PageShell';
import Segmented from '../components/ui/Segmented';
import Skeleton from '../components/ui/Skeleton';
import { inputCls } from '../components/ui/styles';

const NAME_ID = 'leaderboard-public-name';

// One line for those who are not on the board; the name is asked for once they
// want to be. It starts empty (or as the public name chosen before): the
// account's real name is never offered as the public one.
function JoinCard({ onJoined }) {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user?.displayName || '');
  const [error, setError] = useState(null);
  const [joining, setJoining] = useState(false);

  const show = () => {
    flushSync(() => setOpen(true));
    document.getElementById(NAME_ID)?.focus();
  };
  // Said under the field, which takes focus with the error already on it (M-12).
  const refuse = (message) => {
    flushSync(() => setError(message));
    document.getElementById(NAME_ID)?.focus();
  };
  const join = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 3) { refuse(t('settings.community.nameTooShort')); return; }
    setJoining(true);
    try {
      const res = await authAPI.updateProfile({ leaderboardOptIn: true, displayName: trimmed });
      updateUser(res.data.data);
      showToast(t('leaderboard.joined'), 'success');
      onJoined();
    } catch (err) {
      const message = apiErrorMessage(err, t);
      if (/^DISPLAY_NAME_/.test(err?.response?.data?.code ?? '')) refuse(message);
      else showToast(message, 'error');
    } finally {
      setJoining(false);
    }
  };

  return (
    <Card as="div" className="mb-4">
      {!open ? (
        <div className="flex items-center justify-between gap-4">
          <p className="text-ui text-ink-2">{t('leaderboard.notOnIt')}</p>
          <Button size="sm" className="shrink-0" onClick={show}>{t('leaderboard.joinButton')}</Button>
        </div>
      ) : (
        <form onSubmit={join}>
          <Field id={NAME_ID} label={t('settings.community.publicName')} error={error} help={t('settings.community.publicNameHelp')}>
            <div className="flex gap-2">
              <input
                id={NAME_ID}
                type="text"
                autoComplete="off"
                maxLength={30}
                value={name}
                onChange={(e) => { setName(e.target.value); setError(null); }}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${NAME_ID}-error` : `${NAME_ID}-help`}
                className={`${inputCls} min-w-0`}
              />
              <Button type="submit" className="h-11 shrink-0" loading={joining}>{t('leaderboard.joinButton')}</Button>
            </div>
          </Field>
        </form>
      )}
    </Card>
  );
}

// The first three places stand out by their number's own disc.
const PLACE = { 1: 'bg-review-soft text-review-ink', 2: 'bg-sunken text-ink', 3: 'bg-sunken text-ink' };

const Row = ({ entry, showStreak }) => {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  return (
    <tr className={entry.isMe ? 'bg-brand-soft' : ''} aria-current={entry.isMe || undefined}>
      <td className="w-14 ps-3 sm:ps-5 py-2.5">
        <span className={`w-8 h-8 rounded-full inline-flex items-center justify-center text-sm font-semibold ${PLACE[entry.rank] ?? 'text-muted'}`}>{fmtNum(entry.rank)}</span>
      </td>
      {/* A row is about a person, so the name heads it. */}
      <th scope="row" className="py-2.5 px-2 text-start font-medium text-ink max-w-0 w-full">
        <span className="flex flex-wrap items-center gap-x-2 min-w-0">
          {/* Isolated, so "Bilal K." keeps its full stop at its end in Arabic. */}
          <bdi className="min-w-0 wrap-break-word leading-snug">{entry.displayName}</bdi>
          {entry.isMe && <span className="shrink-0 text-caption font-semibold text-brand-ink">{t('leaderboard.you')}</span>}
        </span>
      </th>
      {showStreak && <td className="py-2.5 px-2 text-end text-ink-2">{fmtNum(entry.streak)}</td>}
      <td className="py-2.5 ps-2 pe-4 sm:pe-6 text-end font-semibold text-ink">{fmtNum(entry.pages)}</td>
    </tr>
  );
};

export default function Leaderboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [period, setPeriod] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null); // null | 'request' | 'content' (reportLoadFailure)
  const optedIn = !!user?.leaderboardOptIn;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await leaderboardAPI.get(period);
      setData(res.data.data);
    } catch (err) {
      setError(reportLoadFailure(err, 'leaderboard'));
    } finally {
      setLoading(false);
    }
  }, [period]);
  useEffect(() => { load(); }, [load]);

  // A streak is a count of days up to now, so it has no place in "this week".
  const showStreak = period === 'all';
  const entries = data?.entries ?? [];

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

      {!optedIn && <JoinCard onJoined={load} />}

      {error && !loading ? <ErrorNotice onRetry={load} message={error === 'content' ? t('common.loadFailedContent') : undefined} /> : (
        <Card padded={false} className="overflow-hidden">
          {loading ? (
            <div className="p-4 sm:p-6 space-y-3">{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : entries.length === 0 ? (
            <EmptyState icon={FiAward} title={t(period === 'week' ? 'leaderboard.emptyWeek' : 'leaderboard.empty')} text={t('leaderboard.emptyHint')} />
          ) : (
            <table className="w-full text-ui tabular-nums">
              <caption className="sr-only">{t('leaderboard.title')}: {t(period === 'week' ? 'leaderboard.thisWeek' : 'leaderboard.allTime')}</caption>
              <thead className="text-caption text-muted">
                <tr className="border-b border-line">
                  <th scope="col" className="ps-3 sm:ps-5 py-3 font-medium text-start"><span className="sr-only">{t('leaderboard.rank')}</span></th>
                  <th scope="col" className="px-2 py-3 font-medium text-start">{t('leaderboard.player')}</th>
                  {showStreak && <th scope="col" className="px-2 py-3 font-medium text-end">{t('leaderboard.streak')}</th>}
                  <th scope="col" className="ps-2 pe-4 sm:pe-6 py-3 font-medium text-end">{t('leaderboard.pages')}</th>
                </tr>
              </thead>
              {/* Ranks are unique within a board; entries carry no user ids (only isMe). */}
              <tbody className="divide-y divide-line">
                {entries.map((entry) => <Row key={entry.rank} entry={entry} showStreak={showStreak} />)}
              </tbody>
              {/* The reader's own place, when it is below the ones listed. */}
              {data.me && !data.meInTop && (
                <tfoot className="border-t-4 border-double border-line-strong"><Row entry={data.me} showStreak={showStreak} /></tfoot>
              )}
            </table>
          )}
        </Card>
      )}

      {!loading && !error && optedIn && !data?.me && entries.length > 0 && (
        <p className="mt-4 text-center text-sm text-muted">{t('leaderboard.notRankedYet')}</p>
      )}
    </PageShell>
  );
}
