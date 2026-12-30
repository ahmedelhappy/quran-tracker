import { surahName } from '../../data/surahPages';
import BasmalaGlyph from './BasmalaGlyph';

// The class names that draw neighbouring words of one kind as ONE continuous band instead of a row of
// little boxes: they share a flat edge, and only the two ENDS of a run are rounded. By LINE, so a verse
// that wraps gets a capped run on each. Backgrounds only: nothing here changes a box, so the fixed frame
// is untouched.
const bandOf = (kinds, i, { name, start, end }) => (kinds[i]
  ? [name(kinds[i]), kinds[i - 1] !== kinds[i] && start, kinds[i + 1] !== kinds[i] && end]
  : []);
const VERSE_BAND = { name: (kind) => `is-${kind}`, start: 'is-run-start', end: 'is-run-end' };
const HIT_BAND = { name: (kind) => `is-search-${kind}`, start: 'is-hit-start', end: 'is-hit-end' };

// A dot on the verse's medallion, inside the word's box so that the line's clip never cuts it, and
// absolutely placed so it moves no glyph. It opens the note, unless something else owns the taps.
function NoteDot({ label, onOpen }) {
  if (!onOpen) return <span className="mushaf-note-dot" aria-hidden="true" />;
  return (
    <button
      type="button"
      className="mushaf-note-dot"
      aria-label={label}
      title={label}
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}

// A word: a glyph of the page's own font. The glyphs are private-use characters, noise to anything that
// is not this font, so they are hidden from screen readers, and the first word of a verse on the page is
// the button for the whole verse (`button`: its attributes); a button per word would be hundreds of tab
// stops.
function Word({ word, className, fontFamily, isCovered, button, handlers, note }) {
  return (
    <span
      data-verse-key={word.verseKey}
      data-word-position={word.position}
      {...button}
      className={`mushaf-word ${className}`}
      style={fontFamily ? { fontFamily } : undefined}
      {...handlers}
    >
      <span className={isCovered ? 'mushaf-concealed' : undefined} aria-hidden="true">{word.glyph}</span>
      {note}
    </span>
  );
}

// One of the page's 15 rows, at its true printed place (`style`): words, a surah's plate, its basmala, or
// nothing.
//   verses    how verses look: tintOf(word), hitOf(word), buttonOf(word), openMenu(verseKey)
//   marks     { colorOf, noteVerses, hardVerses, noteLabel, onOpenNote }
//   presses   hooks/mushaf/useWordPresses.js
export default function MushafLine({ line, style, fontFamily, verses, marks, presses, isTesting }) {
  if (line.type === 'blank') return <div className="mushaf-blank" style={style} aria-hidden="true" />;
  if (line.type === 'surah') {
    return (
      <div className="mushaf-surah-line" style={style}>
        <div className="mushaf-surah-frame" role="img" lang="ar" aria-label={`سورة ${surahName(line.surahNumber, true)}`}>
          <span className="mushaf-surah-glyph">{`${String(line.surahNumber).padStart(3, '0')}surah`}</span>
        </div>
      </div>
    );
  }
  if (line.type === 'basmala') {
    return <div className="mushaf-surah-line" style={style}><BasmalaGlyph className="mushaf-basmala-glyph" /></div>;
  }

  const tints = line.words.map(verses.tintOf);
  const hits = line.words.map(verses.hitOf);
  const classOf = (word, i) => {
    const color = marks.colorOf(word.verseKey, word.position);
    return [
      word.charType === 'end' && 'mushaf-word--mark',
      ...bandOf(tints, i, VERSE_BAND),
      !tints[i] && !isTesting && presses.hover?.verseKey === word.verseKey && 'is-hover',
      color && `is-hl-${color}`,
      marks.hardVerses.has(word.verseKey) && 'is-hard',
      ...bandOf(hits, i, HIT_BAND),
    ].filter(Boolean).join(' ');
  };
  const noteOf = ({ charType, verseKey }) => charType === 'end' && marks.noteVerses.has(verseKey) && (
    <NoteDot label={marks.noteLabel} onOpen={marks.onOpenNote && (() => marks.onOpenNote(verseKey))} />
  );
  return (
    <div className={`mushaf-line${line.centered ? ' is-centered' : ''}`} style={style}>
      {line.words.map((word, i) => (
        <Word
          key={`${word.verseKey}-${word.position}`}
          word={word}
          fontFamily={fontFamily}
          className={classOf(word, i)}
          isCovered={presses.isCovered(word, line.lineNumber, i)}
          button={verses.buttonOf(word)}
          handlers={{
            ...presses.handlers(word, line.lineNumber, i),
            // The browser's own menu has nothing to offer on glyphs that can't be selected or copied,
            // and on a touch screen it would open in the middle of a long press.
            onContextMenu: (e) => { e.preventDefault(); verses.openMenu?.(word.verseKey); },
          }}
          note={noteOf(word)}
        />
      ))}
    </div>
  );
}
