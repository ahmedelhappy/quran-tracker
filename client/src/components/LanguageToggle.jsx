import { FiGlobe } from 'react-icons/fi';
import { useLanguageSwitch } from '../hooks/useLanguageSwitch';

// Switches between the app's two languages, for the pages of a signed-out
// reader. It names the language it leads to, in that language: someone who
// cannot read this page can still read the way out of it. (Signed in, the
// choice is in the account menu and in Settings.)
const LanguageToggle = ({ className = '' }) => {
  const { language, setLanguage } = useLanguageSwitch();
  const next = language === 'ar' ? 'en' : 'ar';
  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      className={`inline-flex items-center gap-1.5 h-9 px-2.5 pointer-coarse:h-11 rounded-xl text-sm font-medium text-ink-2 hover:text-ink hover:bg-subtle transition-colors ${className}`}
    >
      <FiGlobe className="w-4 h-4" aria-hidden="true" />
      <span lang={next}>{next === 'ar' ? 'العربية' : 'English'}</span>
    </button>
  );
};

export default LanguageToggle;
