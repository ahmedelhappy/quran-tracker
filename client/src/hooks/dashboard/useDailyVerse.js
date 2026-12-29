import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getDailyVerse } from '../../services/dailyVerse';
import { dayOfYear } from '../../utils/dates';

// A verse for the day in the language of the page, never translated from the other. Until it is
// here, and when it can't be fetched, one of the lines kept in the locale files.
export function useDailyVerse() {
  const { t, i18n: { language } } = useTranslation();
  const [fetched, setFetched] = useState(null);
  useEffect(() => {
    let isGone = false;
    getDailyVerse(language).then(
      (verse) => { if (!isGone) setFetched({ language, verse }); },
      () => {},
    );
    return () => { isGone = true; };
  }, [language]);
  if (fetched?.language === language) return fetched.verse;
  const kept = t('dashboard.quotes', { returnObjects: true });
  return kept[dayOfYear() % kept.length];
}
