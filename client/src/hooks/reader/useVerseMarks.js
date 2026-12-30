import { useTranslation } from 'react-i18next';
import { useToast } from '../useToast';

// The marks of one verse, or of a whole page: its colour, and the hard flag. (Notes have a sheet of
// their own: useNote.)
export function useVerseMarks({ annotations, change }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const find = (page, kind, verseKey) =>
    annotations.of(page).find((a) => a.kind === kind && (a.verseKey ?? null) === verseKey);

  // Whether the page's marks are not known, which it says (see useAnnotations.isKnown).
  const refuseUnknown = (page) => {
    if (annotations.isKnown(page)) return false;
    showToast(t('library.annotations.notLoadedYet'), 'error');
    return true;
  };

  const setHard = (pageNumber, verseKey, value) => change(
    [{ kind: 'hard', pageNumber, verseKey, value }], 'hard',
    t(value ? 'library.annotations.hardAdded' : 'library.annotations.hardRemoved'),
  );

  return {
    find,
    refuseUnknown,
    // The colour it already has comes off; another takes its place.
    pressColor: (pageNumber, verseKey, color) => {
      if (refuseUnknown(pageNumber)) return;
      const value = find(pageNumber, 'highlight', verseKey)?.color === color ? null : color;
      change([{ kind: 'highlight', pageNumber, verseKey, value }], 'highlight',
        t(value ? 'library.annotations.highlightAdded' : 'library.annotations.highlightRemoved'));
    },
    // Without a verse, the whole page's flag.
    toggleHard: (pageNumber, verseKey = null) => {
      if (!refuseUnknown(pageNumber)) setHard(pageNumber, verseKey, !find(pageNumber, 'hard', verseKey));
    },
    removeHard: ({ pageNumber, verseKey }) => setHard(pageNumber, verseKey ?? null, false),
  };
}
