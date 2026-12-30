import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { progressAPI } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { joinParts } from '../utils/formatNumber';
import { pagesCovered, splitCoverageForSave, toVerseKeyRanges } from '../utils/unitRanges';
import { daysToFinish, inWords, optionForPage, paceLoad } from '../utils/planOptions';
import Logo from '../components/Logo';
import LanguageToggle from '../components/LanguageToggle';
import MemorizedUnitPicker from '../components/picker/MemorizedUnitPicker';
import PagesPerDay from '../components/plan/PagesPerDay';
import PracticeDays from '../components/plan/PracticeDays';
import ReviewPace from '../components/plan/ReviewPace';
import StartFrom from '../components/plan/StartFrom';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import { TOTAL_PAGES } from '../data/quran';

const STEPS = 3;

// Three short steps: what is memorized, the pace, and the plan that comes out of
// them. Someone starting from zero is asked nothing about reviews, and someone who
// has it all is asked nothing about new pages. Everything can be changed in
// Settings, and Back keeps every answer.
export default function Onboarding() {
  const { refreshUser, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  // Single source of truth: the selection as VERSE ranges (global ayah numbers).
  // A Juz starts at the top of a page, so page-rounding suits it; a Surah, Hizb
  // or quarter-Hizb boundary falls mid-page and adjacent units SHARE that page, so
  // rounding up used to spill a selection into both neighbours. Verses are the
  // honest unit, and the page-shaped tabs read a derived view of them.
  const [coverage, setCoverage] = useState([]);
  const selectedCount = useMemo(() => pagesCovered(coverage), [coverage]);
  const startsFromZero = coverage.length === 0;
  const knowsItAll = selectedCount === TOTAL_PAGES;
  // The Pages tab's rows are the picker's own; it says when they stop being valid.
  const [hasRangeErrors, setHasRangeErrors] = useState(false);

  const [dailyPages, setDailyPages] = useState(1);
  const [offDays, setOffDays] = useState([]);
  // Where new pages start: a direction, or a page of the reader's own choice.
  const [start, setStart] = useState({ direction: 'fromStart', startPage: null });
  const [pace, setPace] = useState('standard'); // a pace, or 'fixed'
  const [fixedCount, setFixedCount] = useState(5);
  const [submitting, setSubmitting] = useState(false);

  const finish = inWords(daysToFinish({ remaining: TOTAL_PAGES - selectedCount, pagesPerDay: dailyPages, offDays }));
  const finishText = finish ? t('onboarding.finishIn', { time: t(`plan.time.${finish.unit}`, { count: finish.value }) }) : null;

  // A step is a page of its own: it starts at its top, with focus on its title, so
  // a screen reader hears where it is and Tab goes on from there.
  const titleRef = useRef(null);
  const shownStep = useRef(1);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    window.scrollTo({ top: 0, behavior: 'instant' });
    titleRef.current?.focus({ preventScroll: true });
  }, [step]);
  // The middle step is all about new pages.
  const next = () => setStep((n) => (n === 1 && knowsItAll ? 3 : n + 1));
  const back = () => setStep((n) => (n === 3 && knowsItAll ? 1 : n - 1));

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      // One request, which the server applies all or nothing (L-18): the whole
      // pages, the sub-page remainder — the mid-page ends of a Surah or Hizb —
      // as verse ranges (stored as partial `segments`, not rounded up to pages),
      // and the plan. It used to be several requests with the account marked
      // onboarded by the first, so a failure part-way left it on the dashboard
      // with part of the selection and the default plan. Now a failed request
      // puts back what it wrote, and pressing the button again is safe. The one
      // exception the server can see — it could not put the rows back — comes
      // as ONBOARDING_PARTIAL, whose message says some pages may be saved.
      // (A server that dies mid-request cannot say anything; see
      // completeOnboarding in progressController.)
      const { fullPages, leftovers } = splitCoverageForSave(coverage);
      await progressAPI.completeOnboarding({
        memorizedPages: fullPages,
        verseRanges: toVerseKeyRanges(leftovers),
        dailyNewPages: dailyPages,
        offDays,
        memorizationDirection: start.direction,
        newMemorizationStartPage: start.startPage,
        ...(pace === 'fixed'
          ? { cycleReviewCount: fixedCount, recentReviewCount: null }
          : { reviewIntensity: pace, cycleReviewCount: null, recentReviewCount: null }),
      });
      // The account is onboarded now. If re-reading it fails, the stale copy
      // would bounce the dashboard straight back here, so mark it locally.
      updateUser({ onboardingComplete: true, dailyNewPages: dailyPages });
      await refreshUser();
      navigate('/dashboard');
    } catch (err) {
      // The reason, in the reader's language: a slow or unreachable server, a
      // rate limit, a partly saved selection — or, for a code with no sentence
      // of its own, "try again". (apiErrorMessage reports anything that is not
      // a failed request; a failed one is logged here with its code.)
      if (err?.isAxiosError) {
        console.warn('Onboarding could not be saved:', {
          status: err.response?.status, code: err.response?.data?.code ?? err.code,
        });
      }
      showToast(apiErrorMessage(err, t, 'onboarding.submitError'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const startName = start.startPage != null
    ? (() => {
      const [unit, n] = (optionForPage(start.startPage) ?? '').split('-');
      return unit === 'juz' ? t('common.juzN', { n }) : t('dashboard.fmtPage', { num: start.startPage });
    })()
    : t(`plan.start.${start.direction}`);
  const dayNames = [0, 1, 2, 3, 4, 5, 6].filter((d) => offDays.includes(d)).map((d) => t(`plan.day${d}`)).join(i18n.language === 'ar' ? '، ' : ', ');
  const reviewLoad = pace === 'fixed' ? fixedCount : paceLoad(pace, selectedCount).pages;

  // The plan in a few lines, each leading back to the step that set it.
  const summary = [
    {
      label: t('onboarding.sumMemorized'),
      value: startsFromZero ? t('onboarding.sumNothing') : t('units.pages', { count: selectedCount }),
      to: 1,
    },
    !knowsItAll && { label: t('onboarding.sumNew'), value: joinParts([t('onboarding.sumPerDay', { count: dailyPages }), startName], i18n.language === 'ar'), to: 2 },
    !knowsItAll && { label: t('onboarding.sumRest'), value: dayNames || t('onboarding.sumNoRest'), to: 2 },
    reviewLoad !== null && !startsFromZero && { label: t('onboarding.sumReview'), value: t('plan.pacePages', { count: reviewLoad }) },
    finishText && { label: t('onboarding.sumFinish'), value: finishText },
  ].filter(Boolean);

  return (
    <div className="min-h-dvh bg-canvas flex flex-col">
      <header className="w-full max-w-2xl mx-auto px-4 sm:px-6 pt-3">
        <div className="flex items-center justify-between min-h-11">
          <Logo />
          <LanguageToggle className="-me-2.5" />
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="grow grid grid-cols-3 gap-1.5" aria-hidden="true">
            {Array.from({ length: STEPS }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-colors ${i < step ? 'bg-brand' : 'bg-sunken'}`} />
            ))}
          </div>
          <p className="shrink-0 text-sm text-ink-2">{t('onboarding.stepOf', { step })}</p>
        </div>
      </header>

      <main id="main-content" className="grow w-full max-w-2xl mx-auto px-4 sm:px-6 pt-7 pb-8">
        <h1 ref={titleRef} tabIndex={-1} className="text-2xl sm:text-[1.75rem] leading-tight font-semibold tracking-tight text-ink">
          {t(`onboarding.title${step}`)}
        </h1>
        <p className="mt-1.5 mb-6 text-base text-ink-2">{t(`onboarding.text${step}`)}</p>

        {step === 1 && (
          <Card as="div"><MemorizedUnitPicker coverage={coverage} setCoverage={setCoverage} onRangeErrorsChange={setHasRangeErrors} /></Card>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Card title={t('plan.pagesTitle')}>
              <PagesPerDay value={dailyPages} onChange={setDailyPages} />
              <p role="status" className="mt-4 text-ui text-ink-2">{finishText && t('onboarding.finishAt', { finish: finishText })}</p>
            </Card>
            <Card title={t('plan.daysTitle')}><PracticeDays offDays={offDays} onChange={setOffDays} /></Card>
            <Card title={t('plan.startTitle')}><StartFrom {...start} onChange={setStart} /></Card>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <Card as="div" padded={false}>
              <dl className="divide-y divide-line">
                {summary.map(({ label, value, to }) => (
                  <div key={label} className="relative ps-4 sm:ps-6 pe-24 min-h-14 py-2 flex flex-col justify-center sm:grid sm:grid-cols-[10rem_minmax(0,1fr)] sm:items-center sm:gap-4">
                    <dt className="text-sm text-muted">{label}</dt>
                    <dd className="text-ui font-medium text-ink">
                      {value}
                      {to && (
                        <Button variant="ghost" size="sm" className="absolute end-2 sm:end-4 top-1/2 -translate-y-1/2" onClick={() => setStep(to)} aria-label={t('onboarding.changeItem', { item: label })}>
                          {t('onboarding.change')}
                        </Button>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
            {!startsFromZero && (
              <Card title={t('plan.reviewTitle')} hint={t('plan.reviewHint')}>
                <ReviewPace pace={pace} count={fixedCount} memorized={selectedCount} onPace={setPace} onCount={setFixedCount} />
              </Card>
            )}
          </div>
        )}
      </main>

      {/* Always in reach, however long the step is. */}
      <div className="sticky bottom-0 z-10 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          {step > 1
            ? <Button variant="ghost" size="lg" className="-ms-3 px-4" onClick={back}>{t('onboarding.back')}</Button>
            : <p role="status" className="text-sm text-ink-2">{startsFromZero ? '' : t('units.pages', { count: selectedCount })}</p>}
          {step < STEPS ? (
            <Button size="lg" onClick={next} disabled={hasRangeErrors}>
              {step === 1 && startsFromZero ? t('onboarding.startFromZero') : t('onboarding.continue')}
            </Button>
          ) : (
            <Button size="lg" onClick={handleSubmit} loading={submitting}>{t('onboarding.finish')}</Button>
          )}
        </div>
      </div>
    </div>
  );
}
