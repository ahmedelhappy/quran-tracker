import { useId, useMemo, useRef } from 'react';
import { useFittedLines } from '../../hooks/mushaf/useFittedLines';
import { useWordPresses } from '../../hooks/mushaf/useWordPresses';
import MushafLine from './MushafLine';

// What a screen reader reads: the page's verses, in order, as text. Clipped to a pixel and absolutely
// placed (index.css), so the printed page is unchanged. The label is in the interface's language and the
// verse in Arabic, each voiced as such.
function SpokenText({ verses, nameOf }) {
  return (
    <div className="mushaf-sr-text">
      {verses.map((verse) => (
        <p key={verse.verseKey}>{nameOf(verse)}: <span lang="ar">{verse.textUthmani}</span></p>
      ))}
    </div>
  );
}

// One printed mushaf page: 15 lines of pre-spaced glyphs, the surahs' plates and the basmalas
// (`pageData`: services/mushaf/pages.js). Words are known by their verse and their place in it.
//
//   reading    { selectedKey, playingKey, isInBand(verseKey), hitOf(verseKey, position), nameOf(verse),
//                onSelect(verseKey), onMenu(verseKey), onActionsKey(verseKey, element), actionsHint }
//              A right-click asks for a verse's actions with `onMenu`, and Enter on the verse already
//              selected with `onActionsKey`, the keyboard's way to the same; either may be null.
//   selfTest   hooks/reader/useSelfTest.js
//   marks      the account's: { colorOf(verseKey, position), noteVerses, hardVerses, noteLabel, onOpenNote }
export default function MushafPage({ pageData, fontFamily, reading, selfTest, marks }) {
  const { lines, verses, ornamental } = pageData;
  const { selectedKey, playingKey, isInBand, hitOf, nameOf, onSelect, onMenu, onActionsKey, actionsHint } = reading;
  const rootRef = useRef(null);
  const hintId = useId();
  const presses = useWordPresses({ pageData, selfTest, selectedKey, onSelect });
  useFittedLines(rootRef, pageData, fontFamily);

  const verseOf = useMemo(() => new Map(verses.map((verse) => [verse.verseKey, verse])), [verses]);
  // A verse's first word on the page.
  const firstWords = useMemo(() => {
    const first = new Map();
    for (const word of lines.flatMap(({ words }) => words ?? [])) if (!first.has(word.verseKey)) first.set(word.verseKey, word);
    return first;
  }, [lines]);

  // The verse being recited, then the one selected, then a span they sit in.
  const tintOf = ({ verseKey }) => {
    if (verseKey === playingKey) return 'playing';
    if (verseKey === selectedKey) return 'selected';
    return isInBand(verseKey) ? 'range' : null;
  };
  const buttonOf = (word) => {
    if (firstWords.get(word.verseKey) !== word) return null;
    const isSelected = word.verseKey === selectedKey;
    // Not in a self-test, whose Enter runs its own reveal and hide.
    const opensActions = isSelected && !selfTest.concealing && onActionsKey;
    return {
      role: 'button',
      tabIndex: 0,
      'aria-label': nameOf(verseOf.get(word.verseKey)),
      'aria-pressed': isSelected,
      'aria-describedby': opensActions ? hintId : undefined,
      onKeyDown: (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (e.key === 'Enter' && opensActions) onActionsKey(word.verseKey, e.currentTarget);
        else presses.press(word);
      },
    };
  };

  return (
    <div ref={rootRef} className={`mushaf-page${ornamental ? ' is-ornamental' : ''}`} onMouseLeave={presses.leave}>
      <SpokenText verses={verses} nameOf={nameOf} />
      <span id={hintId} hidden>{actionsHint}</span>
      {lines.filter(({ type }) => !ornamental || type !== 'blank').map((line) => (
        <MushafLine
          key={line.lineNumber}
          line={line}
          // At its own printed row; the ornamental pages aren't a 15-line grid and flow, centred.
          style={ornamental ? undefined : { gridRow: line.lineNumber }}
          fontFamily={fontFamily}
          verses={{ tintOf, buttonOf, hitOf: ({ verseKey, position }) => hitOf?.(verseKey, position), openMenu: onMenu }}
          marks={marks}
          presses={presses}
          isTesting={!!selfTest.concealing}
        />
      ))}
    </div>
  );
}
