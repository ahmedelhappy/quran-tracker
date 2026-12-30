import { useTranslation } from 'react-i18next';
import { FiClock, FiX } from 'react-icons/fi';
import { keepFocus } from './keepFocus';
import SearchOption, { GroupHead } from './SearchOption';

// The pages read recently, each with a way to take it off the list
// (`list`: hooks/search/useRecentOptions.js).
export default function RecentOptions({ id, list, onRemove, onClear }) {
  const { t } = useTranslation();
  const titleId = `${id}-recent-title`;
  return (
    <div className="pb-3 border-b border-line" data-testid="recent-list">
      <GroupHead className="flex items-center justify-between gap-2">
        <span id={titleId}>{t('library.recent.title')}</span>
        <button
          type="button"
          onMouseDown={keepFocus}
          onClick={onClear}
          data-testid="recent-clear"
          className="min-h-7 px-1 -me-1 font-semibold text-brand-ink hover:underline"
        >
          {t('library.recent.clear')}
        </button>
      </GroupHead>
      <div id={id} role="listbox" aria-labelledby={titleId}>
        {list.rows.map(({ key, label, surah, ago }, i) => (
          <SearchOption key={key} list={list} index={i} data-recent={key} className="flex items-center gap-3 py-2">
            <FiClock className="w-4 h-4 shrink-0 text-muted" aria-hidden="true" />
            <span className="flex-1 min-w-0 flex items-baseline gap-2 text-ui">
              <span className="font-medium text-ink whitespace-nowrap">{label}</span>
              {surah && <span className="truncate text-muted">{surah}</span>}
            </span>
            <span className="shrink-0 text-caption text-muted">{ago}</span>
            <button
              type="button"
              tabIndex={-1}
              onMouseDown={keepFocus}
              onClick={(e) => { e.stopPropagation(); onRemove(key); }}
              aria-label={t('library.recent.remove', { label })}
              data-testid="recent-remove"
              className="w-7 h-7 pointer-coarse:w-10 pointer-coarse:h-10 -me-1.5 shrink-0 rounded-lg flex items-center justify-center text-muted hover:bg-surface hover:text-ink"
            >
              <FiX className="w-4 h-4" aria-hidden="true" />
            </button>
          </SearchOption>
        ))}
      </div>
    </div>
  );
}
