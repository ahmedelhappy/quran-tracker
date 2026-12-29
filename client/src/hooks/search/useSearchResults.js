import { useEffect, useMemo, useState } from 'react';
import { arabicTokens } from '../../utils/arabicText';
import { parseJumps } from '../../utils/searchJumps';
import { useActiveOption } from './useActiveOption';
import { useSearchEngine } from './useSearchEngine';

const DEBOUNCE_MS = 120;
const MIN_LETTERS = 2; // a single letter matches most of the Quran
export const VERSES_SHOWN = 30; // before "show more", and more each time

// The text as it was once the typing paused.
const useSettled = (text) => {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const id = setTimeout(() => setSettled(text), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text]);
  return settled;
};

// One row for each verse, with every place in it: { ord, first (its first place's index), places }.
const versesOf = (occurrences) => {
  const rows = new Map();
  occurrences.forEach((place, index) => {
    if (!rows.has(place.ord)) rows.set(place.ord, { ord: place.ord, first: index, places: [] });
    rows.get(place.ord).places.push(place);
  });
  return [...rows.values()];
};

const answerTo = (query, engine) => {
  const letters = arabicTokens(query).join('').replace(/[0-9]/g, '').length;
  const occurrences = engine && letters >= MIN_LETTERS ? engine.search(query) : [];
  return { letters, jumps: parseJumps(query), occurrences, verses: versesOf(occurrences) };
};

// What to say when there are no verses to show: 'loading' | 'failed' | 'tooShort' | 'nothing'.
const noticeFor = ({ letters, jumps, verses }, { engine, failure, isSettled }) => {
  if (letters >= MIN_LETTERS && !engine) return failure ? 'failed' : 'loading';
  if (jumps.length || verses.length) return null;
  // One Arabic letter is too little to search on; no Arabic at all (a Latin word that names no
  // surah, say) is simply nothing found.
  if (letters > 0 && letters < MIN_LETTERS) return 'tooShort';
  return isSettled ? 'nothing' : null;
};

// What the search box finds, as one list of options:
//   - the places the query names outright, which jump straight there (utils/searchJumps.js);
//   - every verse the words occur in, in mushaf order (services/quranSearch.js), a page at a time.
// The first VERSE is the one picked when there is one, so a word that is also a surah's name
// ("الرحمن") still opens on its first occurrence; the jump is one ↑ (or a click) away.
export function useSearchResults({ isOpen, query, idPrefix, onJump, onPickOccurrence }) {
  const { engine, failure, retry } = useSearchEngine(isOpen);
  const settled = useSettled(query);
  const answer = useMemo(() => answerTo(settled, engine), [settled, engine]);
  const { jumps, occurrences } = answer;

  // A new answer starts at the top of a fresh list.
  const [shown, setShown] = useState(VERSES_SHOWN);
  const [shownOf, setShownOf] = useState(answer);
  if (shownOf !== answer) {
    setShownOf(answer);
    setShown(VERSES_SHOWN);
  }
  const verses = answer.verses.slice(0, shown);
  const hiddenCount = answer.verses.length - verses.length;

  // Everything the arrow keys walk through, in screen order: what choosing each one does.
  const choices = [
    ...jumps.map((jump) => () => onJump(jump)),
    ...verses.map(({ first }) => () => onPickOccurrence({ query: settled.trim(), occurrences, index: first })),
    ...(hiddenCount > 0 ? [() => setShown(shown + VERSES_SHOWN)] : []),
  ];
  const active = useActiveOption({
    idPrefix,
    count: choices.length,
    start: verses.length ? jumps.length : 0,
    startsOverWith: answer,
    showsMoreWith: shown,
  });

  const isSettled = settled === query;
  return {
    active, choices, jumps, verses, hiddenCount, retry, failure,
    occurrenceCount: occurrences.length,
    verseCount: answer.verses.length,
    wordsOf: engine?.words,
    notice: noticeFor(answer, { engine, failure, isSettled }),
    onKeyDown: (e) => {
      if (active.onArrow(e) || e.key !== 'Enter' || !choices.length) return;
      // Still typing: Enter waits, so that it acts on what is in the box.
      if (!isSettled) return;
      e.preventDefault();
      choices[active.index]();
    },
  };
}
