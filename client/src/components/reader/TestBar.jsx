import { useTranslation } from 'react-i18next';
import { FiX } from 'react-icons/fi';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';

// A page that is being recited from memory: how to uncover it, uncovering or
// covering all of it at once, and the way out. Above the page on a computer, in
// the bottom bar on a phone.
export default function TestBar({ hint, revealed, onShowAll, onHideAll, onStop, className = '' }) {
  const { t } = useTranslation();
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <p className="min-w-0 text-caption leading-snug text-ink-2">{hint}</p>
      {onShowAll && <Button variant="ghost" size="sm" className="shrink-0 px-2!" onClick={onShowAll}>{t('library.selfTest.revealAll')}</Button>}
      {onHideAll && revealed && <Button variant="ghost" size="sm" className="shrink-0 px-2!" onClick={onHideAll}>{t('library.selfTest.hideAll')}</Button>}
      <IconButton size="sm" icon={FiX} label={t('library.selfTest.stop')} onClick={onStop} />
    </div>
  );
}
