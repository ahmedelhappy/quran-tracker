import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authAPI } from '../../services/api';
import { joinParts, round1 } from '../../utils/formatNumber';
import { JUZ_RANGES } from '../../data/juzRanges';
import { SURAH_PAGES } from '../../data/surahPages';
import ErrorNotice from '../ErrorNotice';
import PagesPerDay from '../plan/PagesPerDay';
import PracticeDays from '../plan/PracticeDays';
import ReviewPace from '../plan/ReviewPace';
import StartFrom from '../plan/StartFrom';
import UnitSelect from '../plan/UnitSelect';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Disclosure from '../ui/Disclosure';
import Switch from '../ui/Switch';
import WholeNumber from '../ui/WholeNumber';
import { cardCls } from '../ui/styles';
import SaveBar from './SaveBar';

const RECENT_MAX = 20;
// How many of the newest pages come back every day when the reader has not said:
// the server's own rule (progressController.js), shown as the number in effect.
const autoRecent = (pagesPerDay) => Math.max(3, Math.min(Math.ceil((pagesPerDay || 1) * 3), 6));

// The plan as this page edits it, read off the account. `recent: null` leaves the
// number of recent pages to the server.
const planOf = (user) => ({
  pages: user?.dailyNewPages ?? 1,
  offDays: [...(user?.offDays ?? [])].sort(),
  direction: user?.memorizationDirection ?? 'fromStart',
  startPage: user?.newMemorizationStartPage ?? null,
  pace: user?.cycleReviewCount != null ? 'fixed' : (user?.reviewIntensity ?? 'standard'),
  count: user?.cycleReviewCount ?? 5,
  recent: user?.recentReviewCount ?? null,
  cycleStart: user?.cycleReviewStartPage ?? null,
});
// What counts as a change: the fixed number matters only while it is in use.
const samePlan = (a, b) => JSON.stringify({ ...a, offDays: [...a.offDays].sort(), count: a.pace === 'fixed' ? a.count : 0 })
  === JSON.stringify({ ...b, count: b.pace === 'fixed' ? b.count : 0 });

// Where the review cycle starts: with the page reviewed longest ago, or with a
// Juz or surah, at its first memorized page. Only units with one are offered.
const CycleStart = ({ id, page, memorizedPages, onChange }) => {
  const { t } = useTranslation();
  const pages = useMemo(() => new Set(memorizedPages), [memorizedPages]);
  const firstOf = (start, end) => {
    for (let p = start; p <= end; p++) if (pages.has(p)) return p;
    return null;
  };
  const units = [
    ...JUZ_RANGES.map((j) => ({ value: `juz-${j.juz}`, first: firstOf(j.start, j.end) })),
    ...SURAH_PAGES.map((s) => ({ value: `surah-${s.number}`, first: firstOf(s.start, s.end) })),
  ];
  // Two units can begin on the same page, so the one picked is remembered by name;
  // a page that begins none (set some other way) gets an option of its own.
  const [picked, setPicked] = useState(null);
  const matches = units.filter((u) => u.first !== null && u.first === page).map((u) => u.value);
  const value = page == null ? 'auto' : matches.includes(picked) ? picked : matches[0] ?? 'page';
  return (
    <UnitSelect
      id={id}
      aria-describedby={`${id}-hint`}
      value={value}
      onChange={(v) => { setPicked(v); onChange(v === 'auto' ? null : units.find((u) => u.value === v)?.first ?? page); }}
      has={(start, end) => firstOf(start, end) !== null}
      leading={[
        { value: 'auto', label: t('settings.cycleStartNone') },
        ...(value === 'page' ? [{ value: 'page', label: t('dashboard.fmtPage', { num: page }) }] : []),
      ]}
    />
  );
};

export default function PlanSettings({ progressLoad, onRetryLoad, onEditProgress, memorizedJuz, memorizedPages, todayStats }) {
  const { user, updateUser, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { t, i18n } = useTranslation();
  const id = useId();

  const saved = planOf(user);
  const [plan, setPlan] = useState(saved);
  const [saving, setSaving] = useState(false);
  const set = (patch) => setPlan((p) => ({ ...p, ...patch }));
  // Starting over (Discard, or the account changing under the page: a save here,
  // another tab) also closes what the controls had open, hence the new keys.
  const [round, setRound] = useState(0);
  const startOver = useCallback((from) => { setPlan(planOf(from)); setRound((n) => n + 1); }, []);
  useEffect(() => { startOver(user); }, [user, startOver]);
  const dirty = !samePlan(plan, saved);

  const save = async () => {
    setSaving(true);
    try {
      await authAPI.updateProfile({
        dailyNewPages: plan.pages,
        offDays: plan.offDays,
        recentReviewCount: plan.recent,
        memorizationDirection: plan.direction,
        newMemorizationStartPage: plan.startPage,
        // Sent only when it moved: the server restarts the cycle at a new point.
        ...(plan.cycleStart !== saved.cycleStart ? { cycleReviewStartPage: plan.cycleStart } : {}),
        ...(plan.pace === 'fixed' ? { cycleReviewCount: plan.count } : { reviewIntensity: plan.pace, cycleReviewCount: null }),
      });
      await refreshUser();
      showToast(t('settings.planUpdated'), 'success');
    } catch {
      showToast(t('settings.saveFailed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // A switch takes effect at once, so it is not part of the Save bar.
  const paused = user?.pauseNewMemorization === true;
  const [pausing, setPausing] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const togglePause = async (next) => {
    setPausing(true);
    try {
      await authAPI.updateProfile({ pauseNewMemorization: next });
      updateUser({ pauseNewMemorization: next });
      showToast(t(next ? 'settings.pauseMemToastOn' : 'settings.pauseMemToastOff'), 'success');
    } catch {
      showToast(t('settings.saveFailed'), 'error');
    } finally {
      setPausing(false);
    }
  };

  const choosePace = (pace) => {
    // A fixed count starts at what the pace gives today. Unknown (today's stats
    // did not load): the count stays as it is — a made-up 5 could be far from
    // the reader's load (M-14).
    if (pace === 'fixed' && plan.pace !== 'fixed' && todayStats?.dailyReviewTarget != null) {
      set({ pace, count: Math.max(0, todayStats.dailyReviewTarget) });
    } else set({ pace });
  };

  const completeJuz = memorizedJuz.filter((j) => j.isComplete).length;
  const total = todayStats?.totalMemorized ?? memorizedPages.length;

  return (
    <div className="space-y-4">
      <Card
        title={t('settings.priorMem')}
        action={(
          <Button variant="secondary" size="sm" onClick={onEditProgress} disabled={progressLoad !== 'ready'} loading={progressLoad === 'loading'}>
            {t('settings.editProgress')}
          </Button>
        )}
      >
        {progressLoad === 'error'
          ? <ErrorNotice message={t('settings.progressLoadFailed')} onRetry={onRetryLoad} />
          : (
            <p className="-mt-2 text-ui text-ink-2">
              {progressLoad === 'loading'
                ? t('common.loading')
                : total > 0
                  ? joinParts([t('units.pages', { count: round1(total) }), t('settings.juzComplete', { count: completeJuz })], i18n.language === 'ar')
                  : t('settings.nothingYet')}
            </p>
          )}
      </Card>

      <Card title={t('plan.pagesTitle')}>
        <PagesPerDay key={round} value={plan.pages} onChange={(pages) => set({ pages })} />
      </Card>

      <Card title={t('plan.daysTitle')} hint={t('settings.daysHint')}>
        <PracticeDays offDays={plan.offDays} onChange={(offDays) => set({ offDays })} />
      </Card>

      <Card title={t('plan.reviewTitle')} hint={t('plan.reviewHint')}>
        <ReviewPace pace={plan.pace} count={plan.count} min={0} memorized={todayStats?.totalMemorized} onPace={choosePace} onCount={(count) => set({ count })} />
      </Card>

      <Card title={t('plan.startTitle')} hint={t('settings.startHint')}>
        <StartFrom direction={plan.direction} startPage={plan.startPage} onChange={set} />
      </Card>

      {/* New pages paused is the one thing in here that changes the whole plan, so the
          folded row says it. */}
      <Disclosure
        title={t('settings.advanced')}
        summary={paused && !moreOpen ? t('settings.pauseMemTitle') : null}
        open={moreOpen}
        onOpenChange={setMoreOpen}
        className={cardCls}
        buttonClassName="px-4 sm:px-6 min-h-14 rounded-2xl"
        bodyClassName="px-4 sm:px-6 pb-5 space-y-6"
      >
        <Switch checked={paused} onChange={togglePause} disabled={pausing} label={t('settings.pauseMemTitle')} description={t('settings.pauseMemDesc')} />
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <label htmlFor={`${id}-recent`} className="text-ui font-medium text-ink">{t('settings.recentReviewLabel')}</label>
            <p id={`${id}-recent-hint`} className="text-sm text-muted">{t('settings.recentReviewHint')}</p>
          </div>
          <WholeNumber
            id={`${id}-recent`} aria-describedby={`${id}-recent-hint`} className="w-20! shrink-0"
            value={plan.recent ?? autoRecent(plan.pages)} min={0} max={RECENT_MAX} onChange={(recent) => set({ recent })}
          />
        </div>
        <div>
          <label htmlFor={`${id}-cycle`} className="text-ui font-medium text-ink">{t('settings.cycleStartTitle')}</label>
          <p id={`${id}-cycle-hint`} className="mb-2 text-sm text-muted">{t('settings.cycleStartDesc')}</p>
          <CycleStart id={`${id}-cycle`} page={plan.cycleStart} memorizedPages={memorizedPages} onChange={(cycleStart) => set({ cycleStart })} />
        </div>
      </Disclosure>

      <SaveBar show={dirty} saving={saving} onSave={save} onDiscard={() => startOver(user)} />
    </div>
  );
}
