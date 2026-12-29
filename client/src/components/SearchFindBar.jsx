import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FiSearch, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import Button from './ui/Button';
import IconButton from './ui/IconButton';

// The occurrence bar: where in a search's hits the reader is ("3 / 47"), a step
// either way, and Done.
//
// WHERE it sits is the point. The mushaf fits the window by a settled decision —
// its height is the window minus a fixed budget of chrome (index.css,
// --mushaf-chrome) — so nothing new may take room from it, sit in the reading
// column, or float over the text. The one strip that budget already gives away is
// the navbar's, so the bar takes over THAT band while a search is being stepped
// through, the way a phone's find-in-page takes over its toolbar: same height,
// same surface, fixed to the top. It cannot cover a glyph the navbar would not
// already cover, it changes nothing about the page's size or position, and it is
// nowhere near the audio bar, the zoom control or the edge arrows. Done gives the
// band back to the navbar.
//
// The arrows follow the book, not the interface language: the mushaf is read
// right to left, so FORWARD is the LEFT arrow in both languages — exactly the
// pager's convention (dir="ltr" pins the physical order).
//
// Keys, while focus is in the bar (it takes focus when a result is picked):
// Enter = next, Shift+Enter = previous, Escape = Done. F3 / Shift+F3 work from
// anywhere on the page (the reader handles those).
const SearchFindBar = forwardRef(function SearchFindBar(
  { query, index, total, announce, onNext, onPrev, onDone, onEdit, fmtNum },
  ref,
) {
  const { t } = useTranslation();

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onDone(); return; }
    if (e.key !== 'Enter') return;
    if (e.shiftKey) { e.preventDefault(); e.stopPropagation(); onPrev(); return; }
    // A focused button does its own thing on Enter (Done is done, ‹ is next…);
    // anywhere else in the bar Enter steps forward.
    if (e.target.closest('button')) return;
    e.preventDefault();
    e.stopPropagation();
    onNext();
  };

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="region"
      aria-label={t('library.search.bar.label')}
      onKeyDown={onKeyDown}
      data-keeps-selection
      data-testid="search-find-bar"
      className="search-find-bar fixed top-0 inset-x-0 z-55 h-14 md:h-16 bg-surface border-b border-line"
    >
      <div className="h-full max-w-[760px] mx-auto px-2 sm:px-6 flex items-center gap-1 sm:gap-3">
        <button
          type="button"
          onClick={onEdit}
          aria-label={t('library.search.bar.edit', { q: query })}
          className="min-w-0 flex-1 h-10 pointer-coarse:h-11 flex items-center gap-2 px-3 rounded-xl bg-subtle text-start text-[15px] text-ink hover:bg-sunken transition-colors"
        >
          <FiSearch className="w-4 h-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="truncate" dir="auto">{query}</span>
        </button>

        <div className="flex items-center shrink-0" dir="ltr">
          <IconButton data-testid="search-next" icon={FiChevronLeft} label={t('library.search.bar.next')} placement="bottom" onClick={onNext} disabled={total < 2} />
          <span className="min-w-14 text-center text-sm font-medium tabular-nums text-ink" data-testid="search-position">
            {t('library.search.bar.position', { i: fmtNum(index + 1), n: fmtNum(total) })}
          </span>
          <IconButton data-testid="search-prev" icon={FiChevronRight} label={t('library.search.bar.prev')} placement="bottom" onClick={onPrev} disabled={total < 2} />
        </div>

        <Button variant="ghost" size="sm" data-testid="search-done" className="shrink-0" onClick={onDone}>{t('library.search.bar.done')}</Button>
      </div>
      <span className="sr-only" aria-live="polite">{announce}</span>
    </div>
  );
});

export default SearchFindBar;
