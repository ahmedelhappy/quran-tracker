import { useTranslation } from 'react-i18next';

// The whole page is on its way: its code, or the check of who is signed in. The
// same quiet spinner for both, so one after the other reads as one wait.
export default function PageLoader() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh bg-canvas flex items-center justify-center" role="status">
      <span className="w-8 h-8 border-[3px] border-brand-ink border-t-transparent rounded-full animate-spin" aria-hidden="true" />
      <span className="sr-only">{t('common.loading')}</span>
    </div>
  );
}
