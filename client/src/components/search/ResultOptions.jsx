import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiFile, FiLayers } from 'react-icons/fi';
import { SURAH_BY_NUMBER, surahName } from '../../data/surahPages';
import { useFmtNum } from '../../hooks/useFmtNum';
import { VERSES_SHOWN } from '../../hooks/search/useSearchResults';
import { ordOf, pageOfOrd, verseOfOrd } from '../../utils/verseIndex';
import ErrorNotice from '../ErrorNotice';
import SearchOption, { GroupHead } from './SearchOption';
import Snippet from './Snippet';

const JUMP_ICONS = { verse: FiBookOpen, surah: FiBookOpen, page: FiFile, juz: FiLayers, hizb: FiLayers };

const pageOfJump = ({ type, page, surahNumber, ayahNumber }) => {
  if (type === 'verse') return pageOfOrd(ordOf(surahNumber, ayahNumber));
  if (type === 'surah') return SURAH_BY_NUMBER[surahNumber].start;
  return page;
};

function JumpOption({ list, index, jump }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const Icon = JUMP_ICONS[jump.type];
  const surah = surahName(jump.surahNumber, i18n.language === 'ar');
  const title = {
    verse: () => t('library.search.jump.verse', { surah, ayah: fmtNum(jump.ayahNumber) }),
    surah: () => t('library.search.jump.surah', { surah, n: fmtNum(jump.surahNumber) }),
    page: () => t('library.search.jump.page', { n: fmtNum(jump.page) }),
    juz: () => t('library.search.jump.juz', { n: fmtNum(jump.juz) }),
    hizb: () => t('library.search.jump.hizb', { n: fmtNum(jump.hizb) }),
  }[jump.type]();
  return (
    <SearchOption list={list} index={index} className="flex items-start gap-3 py-2.5">
      <Icon className="w-4 h-4 mt-1 shrink-0 text-muted" aria-hidden="true" />
      <span className="flex-1 min-w-0 text-ui font-medium text-ink">{title}</span>
      {jump.type !== 'page' && (
        <span className="mt-0.5 text-caption text-muted shrink-0">
          {t('library.search.pageShort', { n: fmtNum(pageOfJump(jump)) })}
        </span>
      )}
    </SearchOption>
  );
}

function VerseOption({ list, index, verse: { ord, places } }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const { surahNumber, ayahNumber } = verseOfOrd(ord);
  return (
    <SearchOption list={list} index={index} className="search-row flex flex-col gap-0.5 py-2.5">
      <span className="w-full flex items-center gap-2 text-caption">
        <span className="font-medium text-ink">
          {t('library.search.verseRef', { surah: surahName(surahNumber, i18n.language === 'ar'), ayah: fmtNum(ayahNumber) })}
        </span>
        <span className="text-muted">{t('library.search.pageShort', { n: fmtNum(pageOfOrd(ord)) })}</span>
        {places.length > 1 && (
          <span
            className="ms-auto px-1.5 rounded-md bg-review-soft text-review-ink font-medium"
            title={t('library.search.inThisVerse', { count: places.length, n: fmtNum(places.length) })}
          >
            ×{fmtNum(places.length)}
          </span>
        )}
      </span>
      <Snippet words={list.wordsOf(ord)} places={places} />
    </SearchOption>
  );
}

function Verses({ list }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { choices, jumps, verses, hiddenCount, occurrenceCount, verseCount } = list;
  const nextCount = Math.min(hiddenCount, VERSES_SHOWN);
  return (
    <div role="group" aria-label={t('library.search.verses')}>
      <GroupHead className="flex items-center justify-between gap-2">
        <span aria-hidden="true">{t('library.search.verses')}</span>
        <span>
          {t('library.search.occurrences', { count: occurrenceCount, n: fmtNum(occurrenceCount) })}
          {' '}{t('library.search.inVerses', { count: verseCount, n: fmtNum(verseCount) })}
        </span>
      </GroupHead>
      {verses.map((verse, i) => <VerseOption key={verse.ord} list={list} index={jumps.length + i} verse={verse} />)}
      {hiddenCount > 0 && (
        <SearchOption
          list={list}
          index={choices.length - 1}
          data-testid="search-more"
          className="flex justify-center py-2.5 text-sm font-semibold text-brand-ink"
        >
          {t('library.search.showMore', { count: nextCount, n: fmtNum(nextCount), total: fmtNum(hiddenCount) })}
        </SearchOption>
      )}
    </div>
  );
}

// Why there are no verses to show.
function Notice({ list: { notice, failure, retry }, query }) {
  const { t } = useTranslation();
  if (notice === 'loading') {
    return (
      <p className="px-4 py-4 text-sm text-muted flex items-center gap-2" role="status">
        <span className="w-3.5 h-3.5 rounded-full border-2 border-brand-line border-t-brand animate-spin" aria-hidden="true" />
        {t('library.search.loading')}
      </p>
    );
  }
  if (notice === 'failed') {
    // "Check your connection" only when the request failed.
    const message = t(failure === 'content' ? 'library.search.loadErrorContent' : 'library.search.loadError');
    return <ErrorNotice className="m-4" message={message} onRetry={retry} />;
  }
  if (notice === 'tooShort') {
    return <p className="px-4 py-4 text-sm text-muted">{t('library.search.tooShort')}</p>;
  }
  return notice === 'nothing' && (
    <div className="px-4 py-6 text-center" role="status">
      <p className="text-ui font-semibold text-ink">{t('library.search.noResults', { q: query.trim() })}</p>
      <p className="mt-1 text-sm text-muted">{t('library.search.noResultsHint')}</p>
    </div>
  );
}

// What the box found (`list`: hooks/search/useSearchResults.js).
export default function ResultOptions({ id, list, query }) {
  const { t } = useTranslation();
  const { jumps, verses } = list;
  return (
    <div
      id={id}
      role="listbox"
      aria-label={t('library.search.dialogLabel')}
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-2"
    >
      {jumps.length > 0 && (
        <div role="group" aria-label={t('library.search.goTo')}>
          <GroupHead aria-hidden="true">{t('library.search.goTo')}</GroupHead>
          {jumps.map((jump, i) => <JumpOption key={i} list={list} index={i} jump={jump} />)}
        </div>
      )}
      <Notice list={list} query={query} />
      {verses.length > 0 && <Verses list={list} />}
    </div>
  );
}
