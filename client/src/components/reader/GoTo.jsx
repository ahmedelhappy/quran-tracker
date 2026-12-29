import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight, FiSearch } from 'react-icons/fi';
import { SURAH_PAGES } from '../../data/surahPages';
import PageScrubber from '../PageScrubber';
import RecentPagesRow from '../RecentPagesRow';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import Segmented from '../ui/Segmented';
import { inputCls, selectCls } from '../ui/styles';
import { JUZ_START_PAGES } from './options';

// Getting somewhere in the mushaf: by page, by dragging, by Juz or surah, by
// words, or back to what was read lately. `onView` adds the choice of one page or
// two, where there is room for two. `compact` is the phone's sheet: its bar already
// turns pages, and a number pad has no Enter key, so the page field gets a button.
export default function GoTo({
  compact = false, page, maxPage, juz, surah, visiblePages, onNext, onPrev, onGo, onNudge, onScrubbing,
  input, onInput, onSubmit, onSearch, onRecent, onMoreRecent, view, onView, fmtNum,
}) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === 'ar';
  const id = useId();
  const field = (
    <>
      <input
        type="number" inputMode="numeric" min="1" max="604"
        aria-label={t('library.pageLabel')}
        value={input}
        onChange={(e) => onInput(e.target.value)}
        onKeyDown={compact ? undefined : (e) => { if (e.key === 'Enter') onSubmit(); }}
        onBlur={compact ? undefined : onSubmit}
        onFocus={(e) => e.target.select()}
        className={`${inputCls} w-20! px-2! text-center font-semibold tabular-nums`}
      />
      <span className="text-sm text-muted whitespace-nowrap">{t('library.ofPages', { total: fmtNum(604) })}</span>
    </>
  );
  return (
    <div className="space-y-4">
      <div>
        {compact ? (
          <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
            {field}
            <Button type="submit" variant="secondary" className="ms-auto h-11">{t('library.goto.go')}</Button>
          </form>
        ) : (
          // dir=ltr pins the physical layout: the LEFT button always turns forward
          // and the RIGHT goes back, in both languages. The mushaf is a right-to-left
          // book, so forward is always leftward.
          <div className="flex items-center gap-2" data-tour="lib-nav" dir="ltr">
            <IconButton variant="outline" icon={FiChevronLeft} label={t('library.nextPage')} tooltip={t('library.nextPageKey')} onClick={onNext} disabled={page >= maxPage} />
            <div className="grow flex items-center justify-center gap-2" dir={isArabic ? 'rtl' : 'ltr'}>{field}</div>
            <IconButton variant="outline" icon={FiChevronRight} label={t('library.prevPage')} tooltip={t('library.prevPageKey')} onClick={onPrev} disabled={page <= 1} />
          </div>
        )}
        <PageScrubber currentPage={page} onNavigate={onGo} onNudge={onNudge} onScrubbingChange={onScrubbing} fmtNum={fmtNum} />
      </div>

      <div className="grid grid-cols-[5fr_7fr] gap-3">
        <div className="min-w-0">
          <label htmlFor={`${id}-juz`} className="block mb-1 text-[13px] text-muted">{t('progress.juz')}</label>
          <select id={`${id}-juz`} value={juz} onChange={(e) => onGo(JUZ_START_PAGES[Number(e.target.value) - 1])} className={selectCls}>
            {JUZ_START_PAGES.map((_, i) => <option key={i} value={i + 1}>{t('library.juzInfoLabel', { n: fmtNum(i + 1) })}</option>)}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-surah`} className="block mb-1 text-[13px] text-muted">{t('library.surahLabel')}</label>
          <select
            id={`${id}-surah`}
            value={surah ?? ''}
            onChange={(e) => { const s = SURAH_PAGES.find((x) => x.number === Number(e.target.value)); if (s) onGo(s.start); }}
            className={selectCls}
          >
            {SURAH_PAGES.map((s) => <option key={s.number} value={s.number}>{fmtNum(s.number)}. {isArabic ? s.arabic : s.name}</option>)}
          </select>
        </div>
      </div>

      {/* Looks like the field it opens. */}
      <button
        type="button"
        onClick={onSearch}
        data-testid="search-open"
        aria-keyshortcuts="/ Control+K"
        aria-haspopup="dialog"
        className="w-full h-11 px-3.5 rounded-xl border border-field flex items-center gap-2.5 text-start text-[15px] text-muted hover:bg-subtle transition-colors"
      >
        <FiSearch className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="grow truncate">{t('library.search.button')}</span>
        {!compact && <kbd className="search-kbd search-kbd--hint" aria-hidden="true">/</kbd>}
      </button>

      <RecentPagesRow exclude={visiblePages} onPick={onRecent} onMore={onMoreRecent} />

      {onView && (
        <Segmented
          full
          size="sm"
          label={t('library.view.label')}
          value={view}
          onChange={onView}
          options={[{ value: 'single', label: t('library.view.single') }, { value: 'double', label: t('library.view.double') }]}
        />
      )}
    </div>
  );
}
