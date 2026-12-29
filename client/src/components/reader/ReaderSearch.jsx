import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { useReaderContext } from '../../hooks/reader/readerContext';
import { useFmtNum } from '../../hooks/useFmtNum';
import { removeRecentPage } from '../../services/recentPages';
import { isChunkLoadError } from '../../utils/staleChunkReload';
import { verseOfOrd } from '../../utils/verseIndex';
import ErrorBoundary from '../ErrorBoundary';
import { RegionFallback } from '../ErrorNotice';
import SearchFindBar from '../SearchFindBar';

// The box, and the matching it pulls in, load the first time it is opened; the index of words it
// searches loads after that (services/quranSearch.js).
const VerseSearch = lazy(() => import('../VerseSearch'));

// While a search is stepped through, its bar takes the navbar's place (SearchFindBar says why).
export function FindBar() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { names, search, stage: { findBarRef } } = useReaderContext();
  const { query, occurrences, index } = search.find;
  const { surahNumber, ayahNumber } = verseOfOrd(occurrences[index].ord);
  return (
    <SearchFindBar
      ref={findBarRef}
      query={query}
      index={index}
      total={occurrences.length}
      announce={t('library.search.bar.announce', {
        i: fmtNum(index + 1), n: fmtNum(occurrences.length), surah: names.surah(surahNumber), ayah: fmtNum(ayahNumber),
      })}
      onNext={() => search.step(1)}
      onPrev={() => search.step(-1)}
      onDone={search.end}
      onEdit={() => search.open()}
      fmtNum={fmtNum}
    />
  );
}

// Drawn from the first opening on, so that its index and last query are still there the next time.
export function SearchBox() {
  const fmtNum = useFmtNum();
  const { names, nav, search } = useReaderContext();
  const { isOpen } = search;
  return (
    <ErrorBoundary
      name="verse search"
      // Code that could not be fetched can't be fetched again without a reload: the browser
      // remembers a failed import for the life of the page. The page number is in the address.
      fallback={({ error, reset }) => isOpen && (
        <div className="fixed top-24 inset-x-4 z-50 mx-auto max-w-md">
          <RegionFallback
            className="shadow-lg"
            onRetry={isChunkLoadError(error) ? () => window.location.reload() : reset}
            onDismiss={search.close}
          />
        </div>
      )}
    >
      <Suspense fallback={null}>
        <VerseSearch
          open={isOpen}
          query={search.query}
          onQueryChange={search.setQuery}
          onClose={search.close}
          onPickOccurrence={search.pickOccurrence}
          onJump={search.jump}
          fmtNum={fmtNum}
          isArabic={names.isArabic}
          recentExclude={nav.visiblePages}
          onPickRecent={search.pickRecent}
          onRemoveRecent={removeRecentPage}
          onClearRecent={search.clearRecent}
        />
      </Suspense>
    </ErrorBoundary>
  );
}
