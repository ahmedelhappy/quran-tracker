import { useEffect, useRef, useState } from 'react';
import { hideModeStep } from '../../utils/selfTestCycle';
import { useMediaQuery } from '../useMediaQuery';

const COVERED_AHEAD = 5; // words
const TAP_COVERS_MS = 2000;

// The pointer over the words of a page and what a press on one does: it selects the verse, or runs the
// self-test that is on (`selfTest`: hooks/reader/useSelfTest.js).
//
//   'hide'    every word is concealed until it is recalled. A press walks the verse through reveal →
//             select → hide. The pointer lifts ONLY the word right under it, never its neighbours, so the
//             reader still has to recall the rest; a mouse DRAG across words reveals up to each one, for
//             good.
//   'cover'   the text shows, and pointing at the word being recited blurs the next few in reading
//             order (to its LEFT on the line). With no pointer to hover, a tap blurs the verse for a
//             moment.
//
//   hover                     { line, index, verseKey } of the word under the pointer, or null
//   isCovered(word, line, i)  whether the test conceals a word now
//   press(word), handlers(word, line, i), leave()
export function useWordPresses({ pageData, selfTest, selectedKey, onSelect }) {
  const { concealing: mode, isConcealed, revealVerse, revealThrough, hideVerse } = selfTest;
  const hasNoHover = useMediaQuery('(hover: none)');
  const [hover, setHover] = useState(null);
  const [tappedVerse, setTappedVerse] = useState(null);
  const tapTimerRef = useRef(null);
  const dragRef = useRef(null); // the mouse button is down: { hasMoved }
  const skipClickRef = useRef(false); // the click that ends a drag is not a press

  // Another page or another test starts clean.
  const [seen, setSeen] = useState({ page: pageData.page, mode });
  if (seen.page !== pageData.page || seen.mode !== mode) {
    setSeen({ page: pageData.page, mode });
    setHover(null);
    setTappedVerse(null);
  }
  useEffect(() => () => {
    clearTimeout(tapTimerRef.current);
    dragRef.current = null;
  }, [pageData, mode]);

  // The button can be let go anywhere.
  useEffect(() => {
    const onUp = (e) => {
      if (e.pointerType === 'mouse' && dragRef.current?.hasMoved) skipClickRef.current = true;
      dragRef.current = null;
    };
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const coverForAMoment = (verseKey) => {
    clearTimeout(tapTimerRef.current);
    setTappedVerse(verseKey);
    tapTimerRef.current = setTimeout(() => setTappedVerse(null), TAP_COVERS_MS);
  };
  const press = ({ verseKey, position, charType }) => {
    if (mode === 'hide') {
      // By THIS word's own state: a drag that stopped inside a verse leaves it partly shown.
      const step = hideModeStep({ concealed: isConcealed(verseKey, position), selected: verseKey === selectedKey });
      ({ reveal: revealVerse, select: onSelect, hide: hideVerse })[step](verseKey);
    } else if (mode === 'cover' && hasNoHover && charType === 'word') coverForAMoment(verseKey);
    else onSelect(verseKey);
  };

  // Only a change that is drawn renders the page again: in normal reading the hover tints a whole VERSE,
  // so moving between its words changes nothing; the self-tests go by the word.
  const pointAt = (next) => setHover((now) => {
    const isSame = now?.verseKey === next.verseKey && (!mode || (now.line === next.line && now.index === next.index));
    return isSame ? now : next;
  });

  return {
    hover,
    press,
    leave: () => setHover(null),
    isCovered: ({ verseKey, position, charType }, line, index) => {
      if (!mode || charType !== 'word') return false;
      const ahead = hover?.line === line ? index - hover.index : NaN;
      if (mode === 'cover') return verseKey === tappedVerse || (ahead > 0 && ahead <= COVERED_AHEAD);
      return ahead !== 0 && isConcealed(verseKey, position);
    },
    // Touch never starts a drag, so it can't fight the page-turn swipe.
    handlers: (word, line, index) => ({
      onPointerDown: (e) => {
        skipClickRef.current = false;
        if (e.pointerType === 'mouse') dragRef.current = { hasMoved: false };
      },
      onPointerEnter: (e) => {
        pointAt({ line, index, verseKey: word.verseKey });
        if (!dragRef.current || e.pointerType !== 'mouse' || mode !== 'hide') return;
        dragRef.current.hasMoved = true;
        revealThrough(word.verseKey, word.position);
      },
      onClick: () => {
        if (skipClickRef.current) skipClickRef.current = false;
        else press(word);
      },
    }),
  };
}
