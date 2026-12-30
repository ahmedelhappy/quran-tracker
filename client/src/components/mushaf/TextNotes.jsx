import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiMessageSquare, FiX } from 'react-icons/fi';
import { INK_BOX, pointIn } from '../../utils/inkShapes';
import { isSecondaryPress } from '../../utils/selfTestCycle';
import InlineEdit from '../ui/InlineEdit';

const EXCERPT = 60; // characters
const TEXT_MAX = 300;
const DRAG_FROM = 3; // px: less is a tap

const placeOf = ({ x, y }) => ({ left: `${x - INK_BOX.left}px`, top: `${y - INK_BOX.top}px` });

// A note is drawn as an ICON only, its text never on the mushaf; hovering shows how it begins.
function NoteIcon({ note, isActive, at, onDelete, ...press }) {
  const { t } = useTranslation();
  const text = note.text || '';
  const excerpt = text.length > EXCERPT ? `${text.slice(0, EXCERPT)}…` : text;
  return (
    <div className={`mushaf-text-note-anchor${isActive ? ' is-editable' : ''}`} style={placeOf(at)}>
      <button type="button" className={`mushaf-text-note-icon mushaf-text-note--${note.color || 'ink'}`} title={excerpt} aria-label={excerpt} {...press}>
        <FiMessageSquare className="w-full h-full" aria-hidden="true" />
      </button>
      {isActive && (
        <button
          type="button"
          className="mushaf-text-note-del"
          aria-label={t('library.draw.deleteNote')}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); onDelete(); }}
        >
          <FiX className="w-full h-full" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function NoteEditor({ at, text, color, onDone }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  return (
    <div className="mushaf-text-editor" style={placeOf(at)}>
      <InlineEdit
        ref={ref}
        text={text}
        selectsAll={false}
        onDone={onDone}
        maxLength={TEXT_MAX}
        dir="auto"
        placeholder={t('library.draw.textPlaceholder')}
        aria-label={t('library.draw.textPlaceholder')}
        className={`mushaf-text-input mushaf-text-note--${color}`}
      />
      <button
        type="button"
        className="mushaf-text-editor-ok"
        aria-label={t('library.draw.saveNote')}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => ref.current.blur()}
      >
        <FiCheck className="w-full h-full" aria-hidden="true" />
      </button>
    </div>
  );
}

// The free text notes of a page (`notes`: annotations of the kind 'text'). Reading, a press on one opens
// it (`onRead`). While drawing (`isActive`), a tap edits it, a drag moves it and its cross deletes it.
//   editing, setEditing   the one being written, { x, y } for a new one: the ink canvas starts those
//
// Never aria-hidden: hiding its buttons from screen readers left them reachable by Tab but nameless
// (M-12, L8).
export default function TextNotes({
  notes, isActive, color, editing, setEditing, onCreate, onUpdate, onDelete, onRead, onSecondaryPress,
}) {
  const layerRef = useRef(null);
  const [drag, setDrag] = useState(null); // { id, x, y: where it was pressed, at: the note's place once it moves }
  const pointOf = (e) => {
    const [x, y] = pointIn(layerRef.current.getBoundingClientRect(), e.clientX, e.clientY);
    return { x, y };
  };

  // An emptied note is deleted.
  const save = (typed) => {
    setEditing(null);
    const text = typed?.trim();
    if (typed === null || (!text && !editing._id)) return;
    if (!editing._id) onCreate(editing.x, editing.y, text, color);
    else if (text) onUpdate(editing._id, { text });
    else onDelete(editing._id);
  };

  const dragProps = (note) => ({
    onPointerDown: (e) => {
      e.stopPropagation();
      e.preventDefault();
      // A right-click reaches through to the verse, like anywhere else on the page while drawing.
      if (onSecondaryPress && isSecondaryPress(e)) { onSecondaryPress(e.clientX, e.clientY); return; }
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setDrag({ id: note._id, x: e.clientX, y: e.clientY, at: null });
    },
    onPointerMove: (e) => {
      if (drag?.id !== note._id) return;
      const hasMoved = Math.max(Math.abs(e.clientX - drag.x), Math.abs(e.clientY - drag.y)) > DRAG_FROM;
      if (drag.at || hasMoved) setDrag({ ...drag, at: pointOf(e) });
    },
    onPointerUp: (e) => {
      if (drag?.id !== note._id) return;
      setDrag(null);
      if (drag.at) onUpdate(note._id, pointOf(e));
      else setEditing(note);
    },
    onLostPointerCapture: () => setDrag(null),
    onContextMenu: onSecondaryPress ? (e) => e.preventDefault() : undefined,
  });

  return (
    <div ref={layerRef} className="mushaf-text-layer">
      {notes.filter(({ _id }) => _id !== editing?._id).map((note) => (
        <NoteIcon
          key={note._id}
          note={note}
          isActive={isActive}
          at={(drag?.id === note._id && drag.at) || note}
          onDelete={() => onDelete(note._id)}
          {...(isActive ? dragProps(note) : { onClick: (e) => { e.stopPropagation(); onRead(note); } })}
        />
      ))}
      {editing && <NoteEditor key={editing._id ?? 'new'} at={editing} text={editing.text} color={color} onDone={save} />}
    </div>
  );
}
