import InfoHint from '../InfoHint';
import { useTranslation } from 'react-i18next';

// The same first line on every page: the one h1, a hint that says what the page
// is for, and what can be done to the page as a whole at the other end.
export default function PageHeader({ title, hint, children, className = '', titleClassName = 'text-2xl sm:text-[1.75rem]' }) {
  const { t } = useTranslation();
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-3 mb-5 sm:mb-6 ${className}`}>
      <div className="flex items-center gap-2 min-w-0">
        <h1 className={`${titleClassName} leading-tight font-semibold tracking-tight text-ink`}>{title}</h1>
        {hint && <InfoHint text={hint} label={t('hints.aboutPage')} />}
      </div>
      {children}
    </div>
  );
}
