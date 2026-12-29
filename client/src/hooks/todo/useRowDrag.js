import { useEffect, useState } from 'react';
import { pull, shiftOf } from '../../utils/rowDrag';

// Reordering the rows of a list by dragging a grip in each (mouse, pen or touch). The grip captures
// the pointer, so the drag follows it even outside the list. Rows are measured once at the start.
// Dropping calls `onDrop(from, to)`; Escape or a cancelled pointer puts the row back.
//   gripProps(index)   for the grip of a row
//   lookOf(index)      how a row is drawn meanwhile: null at rest, else { isDragged, shift }
export function useRowDrag({ listRef, isLocked, onDrop }) {
  const [drag, setDrag] = useState(null); // { from, to, dy, slot, mids, startY, pointerId }
  const isDragging = drag != null;

  const start = (e, from) => {
    if (e.button !== 0 || listRef.current.children.length < 2 || isLocked) return;
    // No text selection or compatibility mouse events during the drag, which also cancels the
    // click's usual focus, so the grip is focused by hand: the arrow keys then carry on from where
    // the pointer left off.
    e.preventDefault();
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rows = [...listRef.current.children].map((row) => row.getBoundingClientRect());
    setDrag({
      from, to: from, dy: 0,
      slot: rows[from].height + rows[1].top - rows[0].bottom,
      mids: rows.map(({ top, height }) => top + height / 2),
      startY: e.clientY,
      pointerId: e.pointerId,
    });
  };
  const isOurs = (e) => e.pointerId === drag?.pointerId;
  const pulledBy = (e) => pull(drag, e.clientY - drag.startY);
  const move = (e) => { if (isOurs(e)) setDrag({ ...drag, ...pulledBy(e) }); };
  const drop = (e) => {
    if (!isOurs(e)) return;
    const { to } = pulledBy(e);
    setDrag(null);
    if (to !== drag.from) onDrop(drag.from, to);
  };
  const cancel = () => setDrag(null);

  useEffect(() => {
    if (!isDragging) return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      setDrag(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [isDragging]);

  return {
    isDragging,
    lookOf: (index) => drag && { isDragged: index === drag.from, shift: shiftOf(index, drag) },
    gripProps: (index) => ({
      onPointerDown: (e) => start(e, index),
      onPointerMove: move,
      onPointerUp: drop,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
    }),
  };
}
