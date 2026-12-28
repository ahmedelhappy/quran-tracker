import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { progressAPI } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import Logo from '../components/Logo';
import LanguageToggle from '../components/LanguageToggle';
import InfoHint from '../components/InfoHint';
import MemorizedUnitPicker from '../components/MemorizedUnitPicker';
import { SURAH_PAGES } from '../data/surahPages';
import { JUZ_RANGES } from '../data/juzRanges';
import {
  surahOrdRange, coverageOf, fullyCoveredPages, splitCoverageForSave, toVerseKeyRanges,
} from '../utils/unitRanges';
import { countIn } from '../utils/pageRanges';

const DAY_LABEL_KEYS = ['onboarding.dayName0','onboarding.dayName1','onboarding.dayName2','onboarding.dayName3','onboarding.dayName4','onboarding.dayName5','onboarding.dayName6'];

const INTENSITY_OPTIONS = [
  { value: 'light',    labelKey: 'settings.intensityLight',    descKey: 'settings.intensityLightDesc',     divisor: 14 },
  { value: 'standard', labelKey: 'settings.intensityStandard', descKey: 'settings.intensityStandardDesc',  divisor: 10 },
  { value: 'strong',   labelKey: 'settings.intensityIntensive', descKey: 'settings.intensityIntensiveDesc', divisor: 7 },
];

// Approximate daily review pages for a preset given memorized page count.
const estimateReviewPages = (memorized, divisor) =>
  memorized > 0 ? Math.max(1, Math.round(memorized / divisor)) : null;

// Returns display-friendly time estimate from a raw day count. The unit is a
// translation key with plural forms, picked by `value` (t(unitKey, { count: value })).
function formatEstimate(days) {
  if (!days || days <= 0) return null;
  if (days < 7) return { value: days, unitKey: 'onboarding.timeDays' };
  if (days < 30) {
    const weeks = Math.round(days / 7);
    return { value: weeks, unitKey: 'onboarding.timeWeeks' };
  }
  if (days < 365) {
    const months = Math.round(days / 30);
    return { value: months, unitKey: 'onboarding.timeMonths' };
  }
  const years = parseFloat((days / 365).toFixed(1));
  return { value: years, unitKey: 'onboarding.timeYears' };
}

const OnboardingHeader = ({ step }) => {
  const { t } = useTranslation();
  const displayStep = step - 1;
  return (
    <header className="w-full max-w-[800px] mx-auto px-6 py-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <Logo size="md" />
        <div className="flex items-center gap-3">
          <div className="text-xs font-medium text-ink-2 uppercase tracking-wider">
            {t('onboarding.stepOf', { step: displayStep })}
          </div>
          <LanguageToggle variant="icon" />
        </div>
      </div>
      <div className="w-full h-2 bg-sunken rounded-full overflow-hidden">
        <div
          className="h-full bg-review rounded-full transition-all duration-500"
          style={{ width: `${(displayStep / 3) * 100}%` }}
        />
      </div>
    </header>
  );
};

export default function Onboarding() {
  const { refreshUser, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  // Single source of truth: the selection as VERSE ranges (global ayah numbers).
  // A Juz starts at the top of a page, so page-rounding suits it; a Surah, Hizb
  // or quarter-Hizb boundary falls mid-page and adjacent units SHARE that page, so
  // rounding up used to spill a selection into both neighbours. Verses are the
  // honest unit, and the page-shaped tabs read a derived view of them.
  const [coverage, setCoverage] = useState([]);
  const selectedPages = useMemo(() => fullyCoveredPages(coverage), [coverage]);
  // The Range tab's rows are the picker's own; it says when they stop being valid.
  const [hasRangeErrors, setHasRangeErrors] = useState(false);
  const [dailyPages, setDailyPages] = useState(1);
  // 'fromStart' | 'fromEnd' | 'custom' — custom anchors new memorization at a
  // Juz/Surah start page; the selection id keeps only the clicked card highlighted
  // when several share a start page (e.g. the short surahs on page 604).
  const [direction, setDirection] = useState('fromStart');
  const [customStartMode, setCustomStartMode] = useState('juz');
  const [customStartPage, setCustomStartPage] = useState(null);
  const [customStartSel, setCustomStartSel] = useState(null);
  const [reviewIntensity, setReviewIntensity] = useState('standard');
  const [fixedReviewValue, setFixedReviewValue] = useState(5);
  const [offDays, setOffDays] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);

  const selectedCount = selectedPages.size;
  const selectedJuzCount = JUZ_RANGES.filter(({ start, end }) => countIn(selectedPages, start, end) === end - start + 1).length;
  const selectedSurahCount = SURAH_PAGES.filter(s => coverageOf(coverage, surahOrdRange(s.number)) === 'full').length;

  // Client-side estimate
  const activeDays = 7 - offDays.length;
  const effectiveDaily = dailyPages * (activeDays / 7);
  const remaining = 604 - selectedCount;
  const estimatedDays = effectiveDaily > 0 ? Math.ceil(remaining / effectiveDaily) : null;
  const estimateDisplay = formatEstimate(estimatedDays);

  const toggleOffDay = (d) =>
    setOffDays(prev => {
      if (!prev.includes(d) && prev.length === 6) return prev;
      return prev.includes(d) ? prev.filter(x => x !== d) : [...prev, d];
    });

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
        memorizationDirection: direction === 'fromEnd' ? 'fromEnd' : 'fromStart',
        newMemorizationStartPage: direction === 'custom' ? customStartPage : null,
        ...(reviewIntensity === 'fixed'
          ? { cycleReviewCount: fixedReviewValue, recentReviewCount: null }
          : { reviewIntensity, cycleReviewCount: null, recentReviewCount: null }),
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

  // ── STEP 1 — Welcome ──────────────────────────────────
  if (step === 1) return (
    <div className="min-h-screen bg-canvas sacred-pattern flex items-center justify-center p-6">
      {/* Floating, RTL-aware (logical start-*) so it sits at the same top
          corner the rest of the app's controls do in either language. */}
      <div className="fixed top-4 start-4 z-10">
        <LanguageToggle variant="icon" />
      </div>
      <main id="main-content" className="bg-surface rounded-xl sacred-shadow max-w-lg w-full p-8 relative overflow-hidden border border-line ">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#064e3b] via-[#004f35] to-[#064e3b]" />
        <div className="text-center space-y-4">
          <div className="flex justify-center mb-2">
            <Logo size="lg" />
          </div>
          <h1 className="text-2xl font-semibold text-ink ">{t('onboarding.welcome')} {t('onboarding.hifzJourney')}</h1>
          <p className="text-ink-2 leading-relaxed">
            {t('onboarding.welcomeBody')}
          </p>
          <button
            onClick={() => setStep(2)}
            className="w-full bg-brand text-white py-3.5 rounded-lg font-medium hover:bg-brand-hover transition-colors mt-4 flex items-center justify-center gap-2"
          >
            {t('onboarding.letsBegin')} <span className="inline-block rtl:rotate-180" aria-hidden="true">→</span>
          </button>
        </div>
      </main>
    </div>
  );

  // ── STEP 2 — Memorized + Daily Goal ──────────────────
  if (step === 2) return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <OnboardingHeader step={2} />
      <main id="main-content" className="flex-1 w-full max-w-[800px] mx-auto px-6 pb-12 flex flex-col gap-10">

        <section className="flex flex-col gap-4 bg-surface p-6 rounded-xl sacred-shadow border border-line ">
          <div>
            {/* The how-to (the hint line, what each tab selects, that tabs
                combine) is one hint by the heading instead of a box of text. */}
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold text-ink ">{t('onboarding.alreadyMemorized')}</h1>
              <InfoHint
                label={t('hints.howToSelect')}
                text={
                  <span className="flex flex-col gap-1.5">
                    <span>{t('onboarding.alreadyMemorizedHint')}</span>
                    <ul className="flex flex-col gap-1">
                <li><strong>{t('onboarding.byJuz')}</strong> — {t('onboarding.tabGuideByJuz')}</li>
                <li><strong>{t('onboarding.byHizb')}</strong> — {t('onboarding.tabGuideByHizb')}</li>
                <li><strong>{t('onboarding.byQuarterHizb')}</strong> — {t('onboarding.tabGuideByQuarterHizb')}</li>
                <li><strong>{t('onboarding.bySurah')}</strong> — {t('onboarding.tabGuideBySurah')}</li>
                <li><strong>{t('onboarding.byRange')}</strong> — {t('onboarding.tabGuideByRange')}</li>
                    </ul>
                    <span>{t('onboarding.tabGuideCombine')}</span>
                  </span>
                }
              />
            </div>
          </div>


          <MemorizedUnitPicker
            variant="onboarding"
            coverage={coverage}
            setCoverage={setCoverage}
            onRangeErrorsChange={setHasRangeErrors}
          />

          {selectedCount > 0 && (
            <div className="bg-brand-soft rounded-lg px-4 py-2 border border-brand-line ">
              <p className="text-xs text-brand-ink font-medium">
                {t('onboarding.totalSelectedAll', {
                  pages: t('units.pages', { count: selectedCount }),
                  juz: t('units.juz', { count: selectedJuzCount }),
                  surah: t('units.surahs', { count: selectedSurahCount }),
                })}
              </p>
            </div>
          )}
        </section>

        {/* Daily goal */}
        <section className="flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-semibold text-ink ">{t('onboarding.dailyGoalTitle')}</h2>
              <InfoHint text={t('onboarding.dailyGoalDesc')} label={t('onboarding.dailyGoalTitle')} />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { value: 0.5, label: '0.5', subKey: 'onboarding.pagesPerDay' },
              { value: 1,   label: '1',   subKey: 'onboarding.pagesPerDay' },
              { value: 2,   label: '2',   subKey: 'onboarding.pagesPerDay' },
              { value: 5,   label: '5',   subKey: 'onboarding.pagesPerDay', badgeKey: 'onboarding.intense' },
            ].map(({ value, label, subKey, badgeKey }) => (
              <button
                key={value}
                onClick={() => setDailyPages(value)}
                aria-pressed={dailyPages === value}
                className={`flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 transition-colors relative overflow-hidden ${
                  dailyPages === value
                    ? 'border-brand bg-brand-soft text-brand-ink '
                    : 'border-line-strong bg-subtle text-ink-2 hover:bg-subtle '
                }`}
              >
                <span className="text-4xl font-semibold">{label}</span>
                <span className="text-xs">{t(subKey, { count: value })}</span>
                {badgeKey && (
                  <div className="absolute top-0 end-0 bg-review text-white text-[10px] px-2 py-1 rounded-es-lg font-bold">
                    {t(badgeKey)}
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>

        {/* Memorization direction */}
        <section className="flex flex-col gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-semibold text-ink ">{t('onboarding.directionTitle')}</h2>
              <InfoHint
                text={direction === 'fromEnd' ? `${t('onboarding.directionDesc')} ${t('onboarding.directionEndHint')}`
                  : direction === 'custom' ? `${t('onboarding.directionDesc')} ${t('onboarding.directionCustomHint')}`
                  : t('onboarding.directionDesc')}
                label={t('onboarding.directionTitle')}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { value: 'fromStart', titleKey: 'onboarding.directionFromStart', descKey: 'onboarding.directionFromStartDesc' },
              { value: 'fromEnd',   titleKey: 'onboarding.directionFromEnd',   descKey: 'onboarding.directionFromEndDesc' },
              { value: 'custom',    titleKey: 'onboarding.directionCustom',    descKey: 'onboarding.directionCustomDesc' },
            ].map(({ value, titleKey, descKey }) => (
              <button
                key={value}
                onClick={() => setDirection(value)}
                aria-pressed={direction === value}
                className={`flex flex-col items-start gap-1.5 p-5 rounded-xl border-2 text-start transition-colors ${
                  direction === value
                    ? 'border-brand bg-brand-soft text-brand-ink '
                    : 'border-line-strong bg-subtle text-ink-2 hover:bg-subtle '
                }`}
              >
                <span className="font-semibold">{t(titleKey)}</span>
                <span className={`text-xs leading-relaxed ${direction === value ? 'text-brand-ink ' : 'text-muted '}`}>
                  {t(descKey)}
                </span>
              </button>
            ))}
          </div>

          {direction === 'custom' && (
            <div className="bg-surface rounded-xl sacred-shadow border border-line p-4 flex flex-col gap-3">
              <div className="flex gap-2">
                {[
                  { mode: 'juz',   labelKey: 'onboarding.byJuz' },
                  { mode: 'surah', labelKey: 'onboarding.bySurah' },
                ].map(({ mode, labelKey }) => (
                  <button
                    key={mode}
                    onClick={() => setCustomStartMode(mode)}
                    aria-pressed={customStartMode === mode}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      customStartMode === mode
                        ? 'bg-brand text-white border-brand'
                        : 'bg-subtle border-line-strong text-ink-2 hover:border-brand hover:text-brand-ink  '
                    }`}
                  >
                    {t(labelKey)}
                  </button>
                ))}
              </div>

              {customStartMode === 'juz' && (
                <div className="grid grid-cols-5 md:grid-cols-10 gap-2">
                  {JUZ_RANGES.map(({ juz, start }) => (
                    <button
                      key={juz}
                      onClick={() => { setCustomStartPage(start); setCustomStartSel(`juz-${juz}`); }}
                      aria-pressed={customStartSel === `juz-${juz}`}
                      aria-label={t('common.juzN', { n: juz })}
                      className={`aspect-square rounded-lg flex items-center justify-center text-xs font-medium transition-colors border ${
                        customStartSel === `juz-${juz}`
                          ? 'bg-brand text-white border-brand'
                          : 'bg-subtle border-line-strong text-ink-2 hover:border-brand hover:text-brand-ink  '
                      }`}
                    >
                      {juz}
                    </button>
                  ))}
                </div>
              )}

              {customStartMode === 'surah' && (
                <div className="max-h-56 overflow-y-auto rounded-xl border border-line divide-y divide-line ">
                  {SURAH_PAGES.map(s => {
                    const isSelected = customStartSel === `surah-${s.number}`;
                    return (
                      <button
                        key={s.number}
                        onClick={() => { setCustomStartPage(s.start); setCustomStartSel(`surah-${s.number}`); }}
                        aria-pressed={isSelected}
                        className={`w-full flex items-center justify-between px-4 py-2.5 text-start transition-colors ${
                          isSelected ? 'bg-brand text-white' : 'hover:bg-brand-soft text-ink '
                        }`}
                      >
                        <span className="text-sm font-medium">{s.number}. {isArabic ? s.arabic : s.name}</span>
                        <span className={`text-xs shrink-0 ${isSelected ? 'text-white/70' : 'text-muted '}`}>
                          {t('settings.cycleStartPage', { page: s.start })}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {customStartPage && (
                <p className="text-xs text-brand-ink font-medium">
                  ✓ {t('onboarding.directionCustomSelected', { page: customStartPage })}
                </p>
              )}
            </div>
          )}
        </section>

        {/* Navigation */}
        <div className="mt-auto pt-6 flex justify-between items-center border-t border-line ">
          <button
            onClick={() => setStep(1)}
            className="text-sm text-ink-2 hover:text-ink transition-colors flex items-center gap-2 px-4 py-3 rounded-lg hover:bg-subtle "
          >
            <span className="inline-block rtl:rotate-180" aria-hidden="true">←</span> {t('onboarding.back')}
          </button>
          <button
            onClick={() => setStep(3)}
            disabled={hasRangeErrors || (direction === 'custom' && !customStartPage)}
            className="bg-brand text-white px-8 py-4 rounded-xl text-sm font-medium hover:bg-brand-hover transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50"
          >
            {t('onboarding.continue')} <span className="inline-block rtl:rotate-180">→</span>
          </button>
        </div>
      </main>
    </div>
  );

  // ── GENERATING PLAN — Loading screen ─────────────────
  // A page of its own while it shows, so it gets what every page has: the
  // main landmark the skip link points at, and an h1 (M-12).
  if (generatingPlan) return (
    <div className="min-h-screen bg-canvas sacred-pattern flex items-center justify-center p-6">
      <main id="main-content" className="bg-surface rounded-2xl sacred-shadow border border-line max-w-sm w-full p-10 flex flex-col items-center text-center gap-8">
        <div className="relative w-20 h-20 flex-shrink-0">
          <div className="absolute inset-0 rounded-full border-4 border-line " />
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-brand animate-spin" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-ink mb-4">
            {t('onboarding.buildingPlan')}
          </h1>
          <div className="flex items-center justify-center gap-2">
            {[0, 0.2, 0.4].map((delay) => (
              <span
                key={delay}
                className="w-2 h-2 rounded-full bg-brand"
                style={{ animation: `dot-bounce 1.4s ease-in-out infinite`, animationDelay: `${delay}s` }}
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );

  // ── STEP 3 — Review Intensity + Rest Days ─────────────
  if (step === 3) return (
    <div className="min-h-screen bg-canvas sacred-pattern flex flex-col">
      <OnboardingHeader step={3} />
      <main id="main-content" className="flex-1 w-full max-w-[800px] mx-auto px-6 pb-12 flex flex-col gap-8">
        <div className="text-center mb-4">
          <div className="flex items-center justify-center gap-2">
            <h1 className="text-2xl font-semibold text-ink ">{t('onboarding.customizeTitle')}</h1>
            <InfoHint text={t('onboarding.customizeDesc')} label={t('onboarding.customizeTitle')} />
          </div>
        </div>

        <div className="bg-surface rounded-xl sacred-shadow border border-line p-6">
          <div className="flex items-center gap-1.5 mb-4">
            <h2 className="font-semibold text-ink ">{t('onboarding.reviewIntensity')}</h2>
            <InfoHint text={t('onboarding.reviewIntensityDesc')} label={t('onboarding.reviewIntensity')} size="xs" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {INTENSITY_OPTIONS.map(({ value, labelKey, descKey, divisor }) => {
              const estimate = estimateReviewPages(selectedCount, divisor);
              return (
              <label key={value} className="cursor-pointer">
                <input type="radio" name="intensity" value={value} checked={reviewIntensity === value}
                  onChange={() => setReviewIntensity(value)} className="sr-only" />
                <div className={`p-4 rounded-xl border-2 transition-all h-full ${
                  reviewIntensity === value
                    ? 'border-review bg-subtle shadow-sm'
                    : 'border-line-strong bg-subtle '
                }`}>
                  <div className="flex justify-between items-center mb-2">
                    <span className={`font-medium ${reviewIntensity === value ? 'text-review-ink' : 'text-ink '}`}>{t(labelKey)}</span>
                    <span className={`text-sm ${reviewIntensity === value ? 'text-review' : 'text-muted '}`}>
                      {reviewIntensity === value ? '●' : '○'}
                    </span>
                  </div>
                  {estimate != null && (
                    <p className="text-xs font-semibold text-review-ink mb-1">{t('settings.intensityEstimate', { count: estimate })}</p>
                  )}
                  <p className="text-xs text-ink-2 leading-relaxed">{t(descKey)}</p>
                </div>
              </label>
              );
            })}
            {/* Fourth option — fixed page count (mirrors Settings) */}
            <label className="cursor-pointer">
              <input type="radio" name="intensity" value="fixed" checked={reviewIntensity === 'fixed'}
                onChange={() => setReviewIntensity('fixed')} className="sr-only" />
              <div className={`p-4 rounded-xl border-2 transition-all h-full ${
                reviewIntensity === 'fixed'
                  ? 'border-review bg-subtle shadow-sm'
                  : 'border-line-strong bg-subtle '
              }`}>
                <div className="flex justify-between items-center mb-2">
                  <span className={`font-medium ${reviewIntensity === 'fixed' ? 'text-review-ink' : 'text-ink '}`}>{t('settings.modeFixed')}</span>
                  <span className={`text-sm ${reviewIntensity === 'fixed' ? 'text-review' : 'text-muted '}`}>
                    {reviewIntensity === 'fixed' ? '●' : '○'}
                  </span>
                </div>
                <p className="text-xs text-ink-2 leading-relaxed">{t('onboarding.fixedReviewDesc')}</p>
              </div>
            </label>
          </div>

          {reviewIntensity === 'fixed' && (
            <div className="mt-4 flex items-center justify-between gap-4 p-4 bg-subtle rounded-xl border border-line-strong ">
              <div className="min-w-0">
                <p id="onboarding-fixed-review-label" className="text-sm font-medium text-ink ">{t('onboarding.fixedReviewLabel')}</p>
                <p id="onboarding-fixed-review-hint" className="text-xs text-muted ">{t('onboarding.fixedReviewHint')}</p>
              </div>
              <input type="number" min="1" max="40" value={fixedReviewValue}
                aria-labelledby="onboarding-fixed-review-label" aria-describedby="onboarding-fixed-review-hint"
                onChange={e => { const n = parseInt(e.target.value, 10); if (!isNaN(n) && n >= 1 && n <= 40) setFixedReviewValue(n); }}
                className="w-16 shrink-0 border border-line-strong rounded-lg px-2 py-1.5 text-sm text-center bg-subtle text-ink focus:outline-none focus:ring-2 focus:ring-brand" />
            </div>
          )}
        </div>

        <div className="bg-surface rounded-xl sacred-shadow border border-line p-6">
          <div className="flex items-center gap-1.5 mb-4">
            <h2 className="font-semibold text-ink ">{t('onboarding.restDays')}</h2>
            <InfoHint text={t('onboarding.restDaysDesc')} label={t('onboarding.restDays')} size="xs" />
          </div>
          <div className="flex flex-wrap gap-4">
            {DAY_LABEL_KEYS.map((labelKey, i) => (
              <label key={i} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!offDays.includes(i)}
                  onChange={() => toggleOffDay(i)}
                  className="w-5 h-5 rounded border-line-strong accent-brand cursor-pointer"
                />
                <span className="font-medium text-ink ">{t(labelKey)}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted mt-2">
            {t('onboarding.availableDaysHint', { count: 7 - offDays.length })}
          </p>
        </div>

        <div className="flex justify-between items-center border-t border-line pt-6">
          <button onClick={() => setStep(2)} className="text-sm text-ink-2 hover:text-ink transition-colors flex items-center gap-2 px-4 py-3 rounded-lg hover:bg-subtle ">
            <span className="inline-block rtl:rotate-180" aria-hidden="true">←</span> {t('onboarding.back')}
          </button>
          <button
            onClick={() => {
              setGeneratingPlan(true);
              setTimeout(() => { setGeneratingPlan(false); setStep(4); }, 2500);
            }}
            className="bg-brand text-white px-8 py-4 rounded-xl text-sm font-medium hover:bg-brand-hover transition-colors flex items-center gap-2 shadow-sm"
          >
            {t('onboarding.generate')} <span className="inline-block rtl:rotate-180">→</span>
          </button>
        </div>
      </main>
    </div>
  );

  // ── STEP 4 — Plan Ready ───────────────────────────────
  const approxJuz = Math.round(selectedCount / 20.13);
  const offDayLabel = offDays.length > 0 ? offDays.map(d => t(`onboarding.dayName${d}`)).join(', ') : '—';

  return (
    <div className="min-h-screen bg-canvas sacred-pattern flex flex-col">
      <OnboardingHeader step={4} />
      <main id="main-content" className="flex-1 w-full max-w-[800px] mx-auto px-6 pb-12 flex flex-col gap-8">
        <div className="text-center">
          <div className="w-16 h-16 bg-review-soft border-2 border-review-line rounded-2xl flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">⭐</span>
          </div>
          <h1 className="text-2xl font-semibold text-ink ">{t('onboarding.planReady')} ✨</h1>
          <p className="text-sm text-ink-2 mt-2 max-w-md mx-auto">
            {t('onboarding.planReadyBody')}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-brand rounded-2xl p-5 text-white">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#80bea6] mb-1">{t('onboarding.estimatedCompletion')}</p>
            <p className="text-4xl font-bold">{estimateDisplay ? `${estimateDisplay.value}` : '—'}</p>
            <p className="text-sm text-[#80bea6] capitalize">{estimateDisplay ? t(estimateDisplay.unitKey, { count: estimateDisplay.value }) : t('onboarding.timeMonths', { count: 5 })}</p>
          </div>
          <div className="bg-surface rounded-2xl border border-line p-5 sacred-shadow">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-2 mb-1">{t('onboarding.targetGoalLabel')}</p>
            <p className="text-3xl font-bold text-ink ">{t('onboarding.entireQuran')}</p>
            <p className="text-sm text-ink-2 ">{t('onboarding.quranPages')}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { labelKey: 'onboarding.alreadyMemorizedStat', value: t('units.juz', { count: approxJuz }) },
            { labelKey: 'onboarding.dailyNew',             value: t('onboarding.dailyPagesValue', { count: dailyPages }) },
            { labelKey: 'dashboard.review',                value: reviewIntensity === 'fixed' ? t('dashboard.reviewCount', { count: fixedReviewValue }) : t(INTENSITY_OPTIONS.find(o => o.value === reviewIntensity)?.labelKey ?? 'settings.intensityStandard') },
            { labelKey: 'onboarding.offDaysStat',          value: offDayLabel },
          ].map(({ labelKey, value }) => (
            <div key={labelKey} className="bg-surface rounded-xl border border-line p-4 text-center sacred-shadow">
              <p className="text-xs text-ink-2 mb-1">{t(labelKey)}</p>
              <p className="text-sm font-bold text-brand-ink ">{value}</p>
            </div>
          ))}
        </div>

        <div className="bg-surface rounded-xl border border-line p-6 sacred-shadow">
          <h2 className="font-semibold text-ink mb-4">{t('onboarding.tipsTitle')}</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { icon: '🌅', titleKey: 'onboarding.tip1Title', descKey: 'onboarding.tip1Desc' },
              { icon: '📏', titleKey: 'onboarding.tip2Title', descKey: 'onboarding.tip2Desc' },
              { icon: '🎧', titleKey: 'onboarding.tip3Title', descKey: 'onboarding.tip3Desc' },
              { icon: '🌙', titleKey: 'onboarding.tip4Title', descKey: 'onboarding.tip4Desc' },
            ].map(({ icon, titleKey, descKey }) => (
              <div key={titleKey} className="flex gap-3 p-3 bg-subtle rounded-xl">
                <span className="text-xl flex-shrink-0">{icon}</span>
                <div>
                  <p className="text-sm font-semibold text-ink ">{t(titleKey)}</p>
                  <p className="text-xs text-ink-2 mt-0.5 leading-relaxed">{t(descKey)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-between items-center border-t border-line pt-6">
          <button onClick={() => setStep(3)} className="text-sm text-ink-2 hover:text-ink transition-colors flex items-center gap-2 px-4 py-3 rounded-lg hover:bg-subtle ">
            <span className="inline-block rtl:rotate-180" aria-hidden="true">←</span> {t('onboarding.back')}
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="bg-brand text-white px-8 py-4 rounded-xl text-sm font-medium hover:bg-brand-hover transition-colors flex items-center gap-2 shadow-sm disabled:opacity-60"
          >
            {submitting ? t('onboarding.savingBtn') : t('onboarding.startJourney')} <span className="inline-block rtl:rotate-180">→</span>
          </button>
        </div>
      </main>
    </div>
  );
}
