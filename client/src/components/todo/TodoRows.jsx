import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRowDrag } from '../../hooks/todo/useRowDrag';
import TodoRow from './TodoRow';

const keyOf = (item) => item.key ?? item._id;

// Puts focus on an element once the list has re-rendered: back where it was after a move (moving a
// focused node in the DOM can drop its focus), or onto a control that only exists after this render.
// `find` runs then.
const focusNext = (find) => requestAnimationFrame(() => {
  const el = find();
  if (el?.isConnected && document.activeElement !== el) el.focus();
});

// The items, in the reader's own order. Ticked ones stay where they are: an item that jumped to the
// bottom on a tick would move out from under the pointer (and need a place to jump back to on an
// untick). "Clear completed" tidies up.
//   onMoved(place)     said to a screen reader
//   focusField()       where the focus goes once the last item is deleted
export default function TodoRows({ items, actions, hintId, onMoved, focusField }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(null); // an item's key
  const listRef = useRef(null);
  const rowRefs = useRef(new Map());
  const controlOf = (key, name) => rowRefs.current.get(key)?.querySelector(`[data-todo-${name}]`);

  const move = (from, to) => {
    if (to < 0 || to >= items.length) return false;
    actions.move(from, to);
    onMoved(to + 1);
    return true;
  };
  const drag = useRowDrag({
    listRef,
    isLocked: editing != null,
    onDrop: (from, to) => {
      const grip = controlOf(keyOf(items[from]), 'grip');
      const hadFocus = grip && document.activeElement === grip;
      move(from, to);
      if (hadFocus) focusNext(() => grip);
    },
  });

  const remove = (item, index) => {
    // The focus goes to a neighbour (or the field) before this row does.
    const next = items[index + 1] ?? items[index - 1];
    focusNext(() => (next ? controlOf(keyOf(next), 'delete') : focusField()));
    actions.remove(item, index);
  };

  // Finished from the keyboard, the focus goes back to the row's pencil; leaving the field by
  // clicking elsewhere keeps that click's focus.
  const endEdit = (item, text, byKeyboard) => {
    setEditing(null);
    if (byKeyboard) focusNext(() => controlOf(keyOf(item), 'edit'));
    const clean = text?.trim();
    if (clean && clean !== item.text) actions.rename(item, clean);
  };

  return (
    <ul ref={listRef} aria-label={t('todo.listLabel')} className="flex flex-col gap-0.5" data-testid="todo-list">
      {items.map((item, index) => {
        const key = keyOf(item);
        return (
          <TodoRow
            key={key}
            ref={(el) => { rowRefs.current.set(key, el); return () => rowRefs.current.delete(key); }}
            item={item}
            hintId={hintId}
            look={drag.lookOf(index)}
            gripProps={drag.gripProps(index)}
            isEditing={editing === key}
            onEdit={() => setEditing(key)}
            onEdited={(text, byKeyboard) => endEdit(item, text, byKeyboard)}
            onToggle={() => actions.toggle(item)}
            onRemove={() => remove(item, index)}
            onMove={(step, el) => { if (move(index, index + step)) focusNext(() => el); }}
          />
        );
      })}
    </ul>
  );
}
