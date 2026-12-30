import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight, FiSearch } from 'react-icons/fi';
import { JUZ_RANGES, juzOfPage } from '../../../data/juzRanges';
import { TOTAL_PAGES } from '../../../data/quran';
import { SURAH_BY_NUMBER, SURAH_PAGES } from '../../../data/surahPages';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import SurahOptions from '../../SurahOptions';
import Button from '../../ui/Button';
import IconButton from '../../ui/IconButton';
import NumberInput from '../../ui/NumberInput';
import Segmented from '../../ui/Segmented';
import { inputCls, selectCls } from '../../ui/styles';
import PageScrubber from './PageScrubber';
import RecentPagesRow from './RecentPagesRow';
import { useGo } from './useGo';

const surahOfPage = (page) => SURAH_PAGES.find(({ start, end }) => start <= page && page <= end)?.number;

function PageField(props) {
  const { t } = useTranslation();
  const { nav } = useReaderContext();
  return (
    <>
      <NumberInput
        aria-label={t('library.pageLabel')}
        value={nav.pageInput}
        onChange={nav.setPageInput}
        onFocus={(e) => e.target.select()}
        className={`${inputCls} w-20! px-2! text-center font-semibold tabular-nums`}
        {...props}
      />
      <span className="text-sm text-muted whitespace-nowrap">{t('library.ofPages', { total: TOTAL_PAGES })}</span>
    </>
  );
}

// The page by its number, and the ones beside it. On a phone the bar turns the pages already, and a number pad
// has no Enter key, so there the field has a button instead.
function ByNumber() {
  const { t, i18n } = useTranslation();
  const { layout, nav } = useReaderContext();
  const submit = () => {
    nav.commitPageInput();
    layout.closeSheet();
  };
  if (!layout.isWide) {
    return (
      <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <PageField />
        <Button type="submit" variant="secondary" className="ms-auto h-11">{t('library.goto.go')}</Button>
      </form>
    );
  }
  return (
    // dir=ltr pins the physical layout: the LEFT button always turns forward and the RIGHT one goes back, in
    // both languages. The mushaf is a right-to-left book, so forward is always leftward.
    <div className="flex items-center gap-2" data-tour="lib-nav" dir="ltr">
      <IconButton
        variant="outline" icon={FiChevronLeft} label={t('library.nextPage')} tooltip={t('library.nextPageKey')}
        onClick={nav.goNext} disabled={nav.atLast}
      />
      <div className="grow flex items-center justify-center gap-2" dir={i18n.dir()}>
        <PageField onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} onBlur={submit} />
      </div>
      <IconButton
        variant="outline" icon={FiChevronRight} label={t('library.prevPage')} tooltip={t('library.prevPageKey')}
        onClick={nav.goPrev} disabled={nav.atFirst}
      />
    </div>
  );
}

function ByUnit() {
  const { t } = useTranslation();
  const id = useId();
  const { nav: { currentPage }, content } = useReaderContext();
  const go = useGo();
  return (
    <div className="grid grid-cols-[5fr_7fr] gap-3">
      <div className="min-w-0">
        <label htmlFor={`${id}-juz`} className="block mb-1 text-caption text-muted">{t('progress.juz')}</label>
        <select id={`${id}-juz`} value={juzOfPage(currentPage)} onChange={(e) => go(JUZ_RANGES[e.target.value - 1].start)} className={selectCls}>
          {JUZ_RANGES.map(({ juz }) => <option key={juz} value={juz}>{t('library.juzInfoLabel', { n: juz })}</option>)}
        </select>
      </div>
      <div className="min-w-0">
        <label htmlFor={`${id}-surah`} className="block mb-1 text-caption text-muted">{t('library.surahLabel')}</label>
        <select
          id={`${id}-surah`}
          value={content.verses[0]?.surahNumber ?? surahOfPage(currentPage)}
          onChange={(e) => go(SURAH_BY_NUMBER[e.target.value].start)}
          className={selectCls}
        >
          <SurahOptions />
        </select>
      </div>
    </div>
  );
}

// Looks like the field it opens.
function SearchButton() {
  const { t } = useTranslation();
  const { layout, search } = useReaderContext();
  return (
    <button
      type="button"
      onClick={() => { layout.closeSheet(); search.open(); }}
      data-testid="search-open"
      aria-keyshortcuts="/ Control+K"
      aria-haspopup="dialog"
      className="w-full h-11 px-3.5 rounded-xl border border-field flex items-center gap-2.5 text-start text-ui text-muted hover:bg-subtle transition-colors"
    >
      <FiSearch className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span className="grow truncate">{t('library.search.button')}</span>
      {layout.isWide && <kbd className="search-kbd search-kbd--hint" aria-hidden="true">/</kbd>}
    </button>
  );
}

// Getting somewhere in the mushaf: by page, by dragging, by Juz or surah, by words, or back to what was read
// lately. And one page or two, where there is room for two.
export default function GoTo() {
  const { t } = useTranslation();
  const { layout, nav } = useReaderContext();
  return (
    <div className="space-y-4">
      <div>
        <ByNumber />
        <PageScrubber />
      </div>
      <ByUnit />
      <SearchButton />
      <RecentPagesRow />
      {layout.isWide && (
        <Segmented
          full
          size="sm"
          label={t('library.view.label')}
          value={nav.view}
          onChange={nav.setViewMode}
          options={[{ value: 'single', label: t('library.view.single') }, { value: 'double', label: t('library.view.double') }]}
        />
      )}
    </div>
  );
}
