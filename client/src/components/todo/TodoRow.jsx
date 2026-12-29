import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FiEdit2, FiX } from 'react-icons/fi';
import { LuGripVertical } from 'react-icons/lu';
import { MAX_TODO_TEXT } from '../../services/todoBackends';
import Tooltip from '../Tooltip';
import InlineEdit from '../ui/InlineEdit';
import { useTextDirection } from './useTextDirection';

const iconBtn = 'shrink-0 inline-flex items-center justify-center w-7 h-8 pointer-coarse:w-10 pointer-coarse:h-11 rounded-lg text-muted hover:text-ink hover:bg-subtle transition-colors';
// With a mouse, a row's grip, pencil and cross show when the pointer or the keyboard is on that row; a
// list at rest is just its items. Touch has no hover, so there they always show.
const onRowOnly = '[@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100';

// Hover names the gesture; the same text (`hintId`) describes the grip for screen readers. It hangs in
// the margin where there is a mouse, so the items line up with the field above them. It alone takes
// touch, so the rest of the row still scrolls the page.
function Grip({ text, hintId, isDragged, isHintOff, ...rest }) {
  const { t } = useTranslation();
  return (
    <Tooltip label={t('todo.moveHint')} suppressed={isHintOff}>
      <button
        type="button"
        data-todo-grip
        aria-label={t('todo.moveLabel', { text })}
        aria-describedby={hintId}
        className={`${iconBtn} -ms-2 [@media(hover:hover)]:absolute [@media(hover:hover)]:ms-0 [@media(hover:hover)]:-start-[18px] [@media(hover:hover)]:w-4.5 touch-none select-none ${isDragged ? 'cursor-grabbing' : `cursor-grab ${onRowOnly}`}`}
        {...rest}
      >
        <LuGripVertical className="w-4 h-4" aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

// The label is only room for the pointer around the box: 28 px, 44 under a finger. The item's text
// names it (a double click there edits).
function Tick({ isDone, textId, onToggle }) {
  return (
    <label className="shrink-0 inline-flex items-center justify-center w-7 h-7 mt-0.5 -ms-[5px] -me-1 pointer-coarse:w-11 pointer-coarse:h-11 pointer-coarse:mt-0 pointer-coarse:-mx-2 cursor-pointer">
      <input
        type="checkbox"
        checked={isDone}
        onChange={onToggle}
        aria-labelledby={textId}
        className="w-4.5 h-4.5 pointer-coarse:w-5 pointer-coarse:h-5 accent-brand cursor-pointer"
      />
    </label>
  );
}

const rowLook = (look) => {
  if (!look) return '';
  return look.isDragged ? 'z-10 bg-surface shadow-float ring-1 ring-brand-line' : 'transition-transform duration-150';
};

// One item: grip, checkbox, text, and its pencil and cross.
//   look   how it is drawn during a drag, null at rest (hooks/todo/useRowDrag.js)
//   onMove(step, el)   a place up (-1) or down (1), asked for from the keyboard on `el`
export default function TodoRow({ ref, item, hintId, look, gripProps, isEditing, onEdit, onEdited, onToggle, onRemove, onMove }) {
  const { t } = useTranslation();
  const direction = useTextDirection();
  const textId = useId();
  const { text, done: isDone } = item;

  // ↑ / ↓ on the grip; Alt+↑ / Alt+↓ from anywhere in the row, but not while its text is edited, where
  // Alt+arrows belong to the field.
  const onKeyDown = (e) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
    if (!step || isEditing || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!e.altKey && !e.target.closest('[data-todo-grip]')) return;
    e.preventDefault();
    e.stopPropagation();
    onMove(step, e.target);
  };

  return (
    <li
      ref={ref}
      onKeyDown={onKeyDown}
      style={look?.shift ? { transform: `translateY(${look.shift}px)` } : undefined}
      className={`group relative flex items-start gap-0.5 rounded-lg ${rowLook(look)} ${item.pending ? 'opacity-70' : ''}`}
      data-todo-row={text}
    >
      <Grip text={text} hintId={hintId} isDragged={look?.isDragged} isHintOff={!!look} {...gripProps} />
      <Tick isDone={isDone} textId={textId} onToggle={onToggle} />
      {isEditing ? (
        <InlineEdit
          text={text}
          onDone={onEdited}
          {...direction}
          maxLength={MAX_TODO_TEXT}
          aria-label={t('todo.editField')}
          className="flex-1 min-w-0 h-8 pointer-coarse:h-11 rounded-lg border border-brand-ink bg-surface px-1.5 text-sm pointer-coarse:text-base text-ink focus-visible:outline-offset-[-1px]!"
        />
      ) : (
        <>
          <span
            id={textId}
            {...direction}
            onDoubleClick={onEdit}
            className={`flex-1 min-w-0 px-1.5 py-1.5 pointer-coarse:py-3 text-sm leading-snug wrap-anywhere ${isDone ? 'line-through text-muted' : 'text-ink'}`}
          >
            {text}
          </span>
          <span className={`flex items-center ${onRowOnly}`}>
            <Tooltip label={t('todo.editLabel', { text })}>
              <button type="button" data-todo-edit onClick={onEdit} className={iconBtn}>
                <FiEdit2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </Tooltip>
            <Tooltip label={t('todo.deleteLabel', { text })}>
              <button type="button" data-todo-delete onClick={onRemove} className={`${iconBtn} hover:text-danger-ink!`}>
                <FiX className="w-4 h-4" aria-hidden="true" />
              </button>
            </Tooltip>
          </span>
        </>
      )}
    </li>
  );
}
