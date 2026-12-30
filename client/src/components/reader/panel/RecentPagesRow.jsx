import { useTranslation } from 'react-i18next';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import { useRecentRows } from '../../../hooks/useRecentPages';
import Tooltip from '../../Tooltip';
import { useGo } from './useGo';

const MAX_CHIPS = 3;
const CHIP = 'shrink-0 h-8 px-2.5 pointer-coarse:h-11 pointer-coarse:px-3.5 rounded-lg text-sm font-medium transition-colors';

// The last few pages read, one tap each ("291 50 604"), and "More" for the whole list, which is in the search
// box, where each can also be removed and the history cleared. Without the ones on screen; nothing is drawn
// while there is nothing recent.
export default function RecentPagesRow() {
  const { t } = useTranslation();
  const { layout, nav, search } = useReaderContext();
  const go = useGo();
  const recent = useRecentRows(nav.visiblePages);
  if (!recent.length) return null;
  return (
    <div role="group" aria-label={t('library.recent.chipsLabel')} data-testid="recent-row" className="flex items-center gap-1.5 min-w-0">
      <span className="text-caption text-muted me-auto" aria-hidden="true">{t('library.recent.short')}</span>
      {recent.slice(0, MAX_CHIPS).map(({ key, entry, label, surah, ago, short }) => (
        <Tooltip key={key} label={t('library.recent.chip', { label, surah, ago })}>
          <button type="button" onClick={() => go(entry.page)} data-recent={key} className={`${CHIP} bg-subtle text-ink tabular-nums hover:bg-sunken`}>
            {short}
          </button>
        </Tooltip>
      ))}
      <button
        type="button"
        onClick={() => { layout.closeSheet(); search.open({ fresh: true }); }}
        data-testid="recent-more"
        aria-haspopup="dialog"
        className={`${CHIP} text-brand-ink hover:bg-brand-soft`}
      >
        {t('library.recent.more')}
      </button>
    </div>
  );
}
