import { useTranslation } from 'react-i18next';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import Button from '../../ui/Button';

// Picking the two ends of the verses to mark takes the bar over until it is done or called off.
export default function MarkBar() {
  const { t } = useTranslation();
  const { marking } = useReaderContext();
  const prompt = t(marking.first ? 'library.markVerses.tapLast' : 'library.markVerses.tapFirst');
  return (
    <div className="grow flex items-center justify-between gap-3 min-h-12 ps-2">
      <p role="status" className="text-sm font-medium text-ink">{marking.saving ? t('common.loading') : prompt}</p>
      <Button variant="secondary" size="sm" onClick={marking.cancel} disabled={marking.saving}>{t('common.cancel')}</Button>
    </div>
  );
}
