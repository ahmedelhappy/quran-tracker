import { useRecentRows } from '../useRecentPages';
import { useActiveOption } from './useActiveOption';

// The pages read recently, as the search box offers them while nothing is typed: newest first,
// without the ones on screen (`exclude`). None is picked until an arrow key is pressed, so "/", ↓,
// Enter goes back to the last page read. Delete removes the picked one from the list.
export function useRecentOptions({ isOpen, isTyped, exclude, idPrefix, onPick, onRemove }) {
  const rows = useRecentRows(exclude, isOpen);
  const choices = rows.map(({ entry }) => () => onPick(entry));
  const active = useActiveOption({
    idPrefix, count: rows.length, start: -1, startsOverWith: isOpen && !isTyped,
  });

  return {
    active, choices, rows,
    onKeyDown: (e) => {
      if (active.onArrow(e) || active.index < 0) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        choices[active.index]();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        onRemove(rows[active.index].key);
        // The next row moves up into its place and is the one picked now.
        if (active.index === rows.length - 1) active.pick(rows.length - 2);
      }
    },
  };
}
