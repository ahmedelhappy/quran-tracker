import { useCallback, useMemo, useReducer } from 'react';
import { ordOfKey, pageOfOrd } from '../../utils/verseIndex';
import { useLatest } from '../useLatest';

// A passage played straight through is what repeating one meant at first, so `each` starts at 1.
const START = { mode: 'off', verse: 3, start: 1, end: 1, each: 1, whole: 3, said: 0, passes: 0 };

const change = (state, patch) => {
  if (Object.entries(patch).every(([key, value]) => state[key] === value)) return state;
  const counting = 'said' in patch || 'passes' in patch;
  // What is being counted has changed, so a half-finished count would be a lie.
  return { ...state, ...patch, ...(!counting && { said: 0, passes: 0 }) };
};

// How the recitation repeats (the shape utils/recitationOrder.js explains) and how far it is:
// `said` times this verse has been said, `passes` of the passage finished.
//
// Until the reader turns the passage on, its two ends follow what is in front of them: from the
// picked verse, or the first of the page, to the last verse of that page. Once it is on, the
// ends are the reader's own, starting with the ones they saw.
export function useRepeat({ verses, selectedVerseKey }) {
  const [state, set] = useReducer(change, START);

  const inFront = useMemo(() => {
    const start = ordOfKey(selectedVerseKey) ?? ordOfKey(verses[0]?.verseKey);
    if (!start) return null;
    const last = verses.filter((v) => v.page === pageOfOrd(start)).at(-1);
    return { start, end: Math.max(start, ordOfKey(last?.verseKey) ?? start) };
  }, [verses, selectedVerseKey]);

  const repeat = useMemo(
    () => (state.mode === 'range' ? state : { ...state, ...inFront }),
    [state, inFront],
  );
  const latest = useLatest(repeat);
  const setRepeat = useCallback((patch) => {
    const { start, end } = latest.current;
    set(patch.mode === 'range' ? { start, end, ...patch } : patch);
  }, [latest]);
  return { repeat, setRepeat };
}
