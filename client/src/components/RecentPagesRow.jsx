import { useTranslation } from 'react-i18next';
import Tooltip from './Tooltip';
import { useRecentRows } from '../hooks/useRecentPages';

// The last few pages read, one tap each ("291 50 604"), and "More" for the whole
// list — which lives in the search box, where each entry can also be removed and
// the history cleared. Nothing is drawn while there is nothing recent. The page(s)
// on screen (`exclude`) are left out.
const MAX_CHIPS = 3;
const CHIP = 'shrink-0 h-8 px-2.5 pointer-coarse:h-11 pointer-coarse:px-3.5 rounded-lg text-sm font-medium transition-colors';

export default function RecentPagesRow({ exclude, onPick, onMore }) {
  const { t } = useTranslation();
  const recent = useRecentRows(exclude);
  if (!recent.length) return null;
  return (
    <div role="group" aria-label={t('library.recent.chipsLabel')} data-testid="recent-row" className="flex items-center gap-1.5 min-w-0">
      <span className="text-caption text-muted me-auto" aria-hidden="true">{t('library.recent.short')}</span>
      {recent.slice(0, MAX_CHIPS).map((r) => (
        <Tooltip key={r.key} label={t('library.recent.chip', { label: r.label, surah: r.surah, ago: r.ago })}>
          <button type="button" onClick={() => onPick(r.entry)} data-recent={r.key} className={`${CHIP} bg-subtle text-ink tabular-nums hover:bg-sunken`}>
            {r.short}
          </button>
        </Tooltip>
      ))}
      <button type="button" onClick={onMore} data-testid="recent-more" aria-haspopup="dialog" className={`${CHIP} text-brand-ink hover:bg-brand-soft`}>
        {t('library.recent.more')}
      </button>
    </div>
  );
}
