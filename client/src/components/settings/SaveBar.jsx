import { useTranslation } from 'react-i18next';
import Button from '../ui/Button';

// Shows itself while a page of settings has changes that are not saved. The last thing
// in the column, held at the bottom of the window (over a phone's tab bar) until the
// reader gets there, so it never covers the end of the page.
export default function SaveBar({ show, saving, onSave, onDiscard }) {
  const { t } = useTranslation();
  if (!show) return null;
  return (
    <div
      data-save-bar
      className="sticky bottom-[calc(var(--tabbar)+0.75rem)] z-30 rounded-2xl border border-line bg-surface shadow-float ps-4 pe-3 sm:ps-6 py-3 flex items-center justify-between gap-3"
    >
      <p role="status" className="text-sm text-ink-2">{t('settings.unsavedChanges')}</p>
      <div className="flex items-center gap-2 shrink-0">
        <Button variant="ghost" onClick={onDiscard} disabled={saving}>{t('settings.discard')}</Button>
        <Button onClick={onSave} loading={saving}>{t('settings.save')}</Button>
      </div>
    </div>
  );
}
