import { useTranslation } from 'react-i18next';
import Button from '../ui/Button';

// Shows itself while a page of settings has changes that are not saved, at the
// bottom of the window (on a phone, on top of the tab bar).
export default function SaveBar({ show, saving, onSave, onDiscard }) {
  const { t } = useTranslation();
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-(--tabbar) z-30 bg-surface border-t border-line shadow-float">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <p role="status" className="text-sm text-ink-2">{t('settings.unsavedChanges')}</p>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="ghost" onClick={onDiscard} disabled={saving}>{t('settings.discard')}</Button>
          <Button onClick={onSave} loading={saving}>{t('settings.save')}</Button>
        </div>
      </div>
    </div>
  );
}
