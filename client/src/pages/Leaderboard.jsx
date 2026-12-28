import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import InfoHint from '../components/InfoHint';
import { FiAward } from 'react-icons/fi';
import { leaderboardAPI, authAPI } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { apiErrorMessage } from '../utils/apiError';

const MEDALS = { 1: '🥇', 2: '🥈', 3: '🥉' };

const Skeleton = ({ h = 'h-4', w = 'w-full' }) => (
  <div className={`${h} ${w} rounded bg-sunken animate-pulse`} />
);

// A single ranked row. `mine` highlights the signed-in user; `showStreak` adds the
// streak column (all-time tab only).
function Row({ entry, mine, showStreak, t }) {
  return (
    <div
      className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${
        mine
          ? 'bg-brand-soft border-brand-line '
          : 'bg-surface border-line '
      }`}
    >
      <span className="w-9 shrink-0 text-center text-lg font-bold tabular-nums text-brand-ink ">
        {MEDALS[entry.rank] || entry.rank}
      </span>
      <span className="flex-1 min-w-0 truncate font-semibold text-ink ">
        {entry.displayName}
        {mine && (
          <span className="ms-2 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-brand text-white align-middle">
            {t('leaderboard.you')}
          </span>
        )}
      </span>
      {showStreak && (
        <span className="shrink-0 text-sm font-medium text-review-ink tabular-nums">
          🔥 {entry.streak}
        </span>
      )}
      <span className="w-20 shrink-0 text-end font-bold tabular-nums text-brand-ink ">
        {entry.pages}
      </span>
    </div>
  );
}

export default function Leaderboard() {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();

  const [period, setPeriod] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Starts empty (or the public name chosen before): the account's real name is
  // never offered as the public one.
  const [name, setName] = useState(user?.displayName || '');
  const [joining, setJoining] = useState(false);

  const optedIn = !!user?.leaderboardOptIn;

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await leaderboardAPI.get(period);
      setData(res.data.data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const join = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 3) { showToast(t('leaderboard.nameTooShort'), 'error'); return; }
    setJoining(true);
    try {
      const res = await authAPI.updateProfile({ leaderboardOptIn: true, displayName: trimmed });
      updateUser(res.data.data);
      showToast(t('leaderboard.joined'), 'success');
      load();
    } catch (e) {
      showToast(apiErrorMessage(e, t), 'error');
    } finally {
      setJoining(false);
    }
  };

  const showStreak = period === 'all';
  const entries = data?.entries ?? [];

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <Navbar />

      {/* The title bar is part of the page's content, so it sits inside the
          one main landmark with the rest (the skip link lands on its heading). */}
      <main id="main-content" className="flex-1 flex flex-col">
      {/* Header bar */}
      <div className="bg-brand text-white pt-24 pb-10 px-6">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-3xl font-extrabold mb-1 flex items-center gap-2">
            <FiAward className="w-7 h-7" aria-hidden="true" /> {t('leaderboard.title')}
          </h1>
          <p className="text-green-300 dark:text-gray-400 text-sm">{t('leaderboard.subtitle')}</p>
        </div>
      </div>

      <div className="flex-1 max-w-3xl mx-auto w-full px-6 py-8 space-y-6">

        {/* Opt-in card (only when not yet opted in) */}
        {!optedIn && (
          <div className="bg-surface rounded-2xl border border-line p-6">
            <div className="flex items-center gap-1.5 mb-4">
              <h2 className="text-lg font-bold text-ink ">{t('leaderboard.joinTitle')}</h2>
              <InfoHint text={t('leaderboard.joinBody')} label={t('leaderboard.joinTitle')} />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={30}
                placeholder={t('leaderboard.displayNamePlaceholder')}
                aria-label={t('leaderboard.displayNamePlaceholder')}
                aria-describedby="leaderboard-name-hint"
                className="flex-1 px-4 py-2.5 rounded-lg border border-line bg-surface text-ink focus:outline-none focus:ring-2 focus:ring-brand "
              />
              <button
                onClick={join}
                disabled={joining}
                className="inline-flex items-center justify-center gap-2 bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition-colors disabled:opacity-50 shrink-0"
              >
                <FiAward className="w-4 h-4" /> {joining ? t('leaderboard.joining') : t('leaderboard.joinButton')}
              </button>
            </div>
            <p id="leaderboard-name-hint" className="text-xs text-muted mt-2">{t('leaderboard.displayNameHint')}</p>
          </div>
        )}

        {/* Period tabs */}
        <div className="inline-flex rounded-xl bg-sunken p-1">
          {[
            { key: 'week', label: t('leaderboard.thisWeek') },
            { key: 'all', label: t('leaderboard.allTime') },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setPeriod(tab.key)}
              aria-pressed={period === tab.key}
              className={`px-5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                period === tab.key
                  ? 'bg-surface text-brand-ink shadow-sm'
                  : 'text-ink-2 hover:text-brand-ink '
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Column header */}
        {!loading && !error && entries.length > 0 && (
          <div className="flex items-center gap-3 px-4 text-xs font-semibold uppercase tracking-wide text-muted ">
            <span className="w-9 shrink-0 text-center">{t('leaderboard.rank')}</span>
            <span className="flex-1">{t('leaderboard.player')}</span>
            {showStreak && <span className="shrink-0">{t('leaderboard.streak')}</span>}
            <span className="w-20 shrink-0 text-end">{t('leaderboard.pages')}</span>
          </div>
        )}

        {/* Board */}
        {loading ? (
          <div className="space-y-2">
            {Array(6).fill(0).map((_, i) => <Skeleton key={i} h="h-14" />)}
          </div>
        ) : error ? (
          <div className="bg-danger-soft border border-danger-line rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm font-medium text-danger-ink ">{t('common.error')}</p>
            <button onClick={load} className="text-sm font-semibold text-white bg-brand hover:bg-brand-hover px-4 py-2 rounded-lg transition-colors self-start sm:self-auto">
              {t('common.retry')}
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-5xl mb-3">🏅</div>
            <p className="text-base font-semibold text-ink ">{t('leaderboard.empty')}</p>
            <p className="text-sm text-muted mt-1">{t('leaderboard.emptyHint')}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {/* Ranks are unique within a board; entries carry no user ids (only isMe). */}
            {entries.map(entry => (
              <Row key={entry.rank} entry={entry} mine={entry.isMe} showStreak={showStreak} t={t} />
            ))}
          </div>
        )}

        {/* "Your rank" card — only when the user is ranked but outside the visible top */}
        {!loading && !error && data?.me && !data.meInTop && (
          <div className="bg-surface rounded-2xl border border-brand-line p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-2">{t('leaderboard.yourRankTitle')}</p>
            <Row entry={data.me} mine showStreak={showStreak} t={t} />
          </div>
        )}

        {/* Gentle nudge for opted-in users who have no pages yet in this period */}
        {!loading && !error && optedIn && !data?.me && entries.length > 0 && (
          <p className="text-center text-sm text-muted ">{t('leaderboard.notRankedYet')}</p>
        )}
      </div>
      </main>

      <Footer />
    </div>
  );
}
