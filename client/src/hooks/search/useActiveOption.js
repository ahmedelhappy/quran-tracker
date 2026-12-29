import { useEffect, useState } from 'react';

const STEPS = { ArrowDown: 1, ArrowUp: -1 };

// Which option of a list the arrow keys are on, while the focus stays in the box above it (a
// combobox): the box names the option by its id.
//   start            the option picked to begin with; -1 is none, and the first arrow picks an end
//   startsOverWith   goes back to `start` whenever this changes
//   showsMoreWith    the option is brought back into sight when this changes, as when it moves
export function useActiveOption({ idPrefix, count, start, startsOverWith, showsMoreWith }) {
  const [picked, pick] = useState(start);
  const [current, setCurrent] = useState(startsOverWith);
  if (current !== startsOverWith) {
    setCurrent(startsOverWith);
    pick(start);
  }
  const index = Math.min(picked, count - 1);

  const idOf = (i) => `${idPrefix}-${i}`;
  const id = index >= 0 ? idOf(index) : undefined;
  useEffect(() => {
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [id, showsMoreWith]);

  return {
    index, id, idOf, pick,
    // Moves on an arrow key, around the ends. Answers whether the key was one.
    onArrow: (e) => {
      const step = STEPS[e.key];
      if (!step || !count) return false;
      e.preventDefault();
      if (index < 0) pick(step > 0 ? 0 : count - 1);
      else pick((index + step + count) % count);
      return true;
    },
  };
}
