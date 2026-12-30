import { useTranslation } from 'react-i18next';

// An item can be in either script whatever the interface's language: its text takes its direction
// from itself (so "(Ibn Kathir)" or an Arabic line in the English interface orders correctly) but
// stays aligned to the interface's side.
export const useTextDirection = () => {
  const { i18n } = useTranslation();
  return { dir: 'auto', style: { textAlign: i18n.language === 'ar' ? 'right' : 'left' } };
};
