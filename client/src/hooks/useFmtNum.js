import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { toArabicDigits } from '../utils/formatNumber';

// How a number is written in the interface's language: 604 or ٦٠٤, 7.5 or ٧٫٥. For
// every number that is not inside a translated sentence (t() formats those itself,
// see i18n.js).
export function useFmtNum() {
  const { i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  return useCallback((n) => (isArabic ? toArabicDigits(n) : String(n)), [isArabic]);
}
