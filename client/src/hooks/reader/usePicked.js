import { useCallback, useMemo } from 'react';
import { ordOfKey } from '../../utils/verseIndex';

const contains = (span, verseKey) => {
  const ord = ordOfKey(verseKey);
  return span != null && ord != null && ord >= span.startOrd && ord <= span.endOrd;
};

// What the selection comes down to on this page.
//
//   verse       the picked verse, when it is on screen
//   span        the picked run of verses whose actions are up, on screen or not
//   hasActions  whether there is anything here to act on
//   menuShown   whether the actions are beside the verse rather than in the bar
//   isInBand    whether a verse is under the band that marks a run: the one being dragged out, else
//               the picked one. The same band as a single verse's, so ten verses read as one shape
export function usePicked({ selection, dragged, verses, isWide }) {
  const { verseKey, span, menuOpen } = selection;
  const verse = useMemo(() => verses.find((v) => v.verseKey === verseKey) ?? null, [verses, verseKey]);
  const band = dragged ?? span;
  const isInBand = useCallback((key) => contains(band, key), [band]);
  const active = span?.actions && !dragged && verseKey == null ? span : null;
  const hasActions = verse != null || (active != null && verses.some((v) => contains(active, v.verseKey)));
  return { verse, span: active, hasActions, menuShown: isWide && hasActions && menuOpen, isInBand };
}
