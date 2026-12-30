import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { TOTAL_PAGES } from '../data/quran';
import { progressAPI } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { accountFieldsOf, NEW_PLAN } from '../utils/planFields';
import { daysToFinish, inWords } from '../utils/planOptions';
import { pagesCovered, splitCoverageForSave, toVerseKeyRanges } from '../utils/unitRanges';
import { useAuth } from './useAuth';
import { useToast } from './useToast';

// What a new account answers, what follows from it, and saving it.
//
//   coverage         what is memorized, as ranges of VERSES (global numbers). A Surah, Hizb or quarter starts and
//                    ends in the middle of a page and shares that page with its neighbour, so rounding to pages
//                    used to spill a selection into both. The page-shaped tabs show a view of the verses.
//   plan, change     the plan (utils/planFields.js), and changing some of it
//   memorizedCount   pages
//   finishText       when the last page comes at this pace, in words; null with nothing left to learn
//   save()           writes it all, and goes on to the dashboard
export function useOnboarding() {
  const { refreshUser, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [coverage, setCoverage] = useState([]);
  const [plan, setPlan] = useState(NEW_PLAN);
  const [isSaving, setIsSaving] = useState(false);
  const memorizedCount = useMemo(() => pagesCovered(coverage), [coverage]);
  const left = inWords(daysToFinish({ remaining: TOTAL_PAGES - memorizedCount, pagesPerDay: plan.pages, offDays: plan.offDays }));

  const save = async () => {
    setIsSaving(true);
    try {
      // One request, which the server applies all or nothing (L-18): the whole pages, the ends of a Surah or
      // Hizb in the middle of a page as verses, and the plan. A failed one puts back what it wrote, so pressing
      // the button again is safe. The one exception the server can see, that it could not put the rows back,
      // comes as ONBOARDING_PARTIAL, whose message says that some pages may be saved.
      const { fullPages, leftovers } = splitCoverageForSave(coverage);
      await progressAPI.completeOnboarding({
        memorizedPages: fullPages,
        verseRanges: toVerseKeyRanges(leftovers),
        ...accountFieldsOf(plan),
      });
      // The account has its plan now. If reading it again fails, the old copy would send the dashboard straight
      // back here, so it is marked here too.
      updateUser({ onboardingComplete: true, dailyNewPages: plan.pages });
      await refreshUser();
      navigate('/dashboard');
    } catch (error) {
      // (apiErrorMessage reports what is not a failed request; a failed one is logged here with its code.)
      if (error?.isAxiosError) {
        console.warn('Onboarding could not be saved:', {
          status: error.response?.status, code: error.response?.data?.code ?? error.code,
        });
      }
      showToast(apiErrorMessage(error, t, 'onboarding.submitError'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    coverage, setCoverage, plan, memorizedCount, isSaving, save,
    change: (part) => setPlan((current) => ({ ...current, ...part })),
    startsFromZero: coverage.length === 0,
    knowsItAll: memorizedCount === TOTAL_PAGES,
    finishText: left && t('onboarding.finishIn', { time: t(`plan.time.${left.unit}`, { count: left.value }) }),
  };
}
