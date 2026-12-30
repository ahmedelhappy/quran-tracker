import { useTranslation } from 'react-i18next';
import LanguageToggle from '../LanguageToggle';
import Logo from '../Logo';

// The app's name, the language, and how far along the steps are.
export default function StepsHeader({ step, steps }) {
  const { t } = useTranslation();
  return (
    <header className="w-full max-w-2xl mx-auto px-4 sm:px-6 pt-3">
      <div className="flex items-center justify-between min-h-11">
        <Logo />
        <LanguageToggle className="-me-2.5" />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="grow grid grid-cols-3 gap-1.5" aria-hidden="true">
          {Array.from({ length: steps }, (_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-colors ${i < step ? 'bg-brand' : 'bg-sunken'}`} />
          ))}
        </div>
        <p className="shrink-0 text-sm text-ink-2">{t('onboarding.stepOf', { step })}</p>
      </div>
    </header>
  );
}
