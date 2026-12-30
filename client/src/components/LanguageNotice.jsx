import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../hooks/useToast';
import { onLanguageUnavailable } from '../i18n';

const ONCE_IN_MS = 10_000;

// Says that a language's strings could not be fetched (i18n.js has tried again and logged it by then). On a
// switch the screen simply stays in its language, and at the start it falls back to English. Said in the
// language on screen, with English words for when none could be loaded at all, and once in a few seconds: a
// failure at the start and the account's saved language trying again right after would otherwise say the same
// thing twice.
export default function LanguageNotice() {
  const { i18n } = useTranslation();
  const { showToast } = useToast();
  useEffect(() => {
    const saidAt = {};
    return onLanguageUnavailable((code) => {
      if (Date.now() - (saidAt[code] ?? 0) < ONCE_IN_MS) return;
      saidAt[code] = Date.now();
      const language = i18n.t(`common.languageNames.${code}`, { defaultValue: code === 'ar' ? 'Arabic' : 'English' });
      showToast(i18n.t('common.languageUnavailable', {
        language,
        defaultValue: 'Couldn’t load {{language}}. Check your connection and try again.',
      }), 'error');
    });
  }, [i18n, showToast]);
  return null;
}
