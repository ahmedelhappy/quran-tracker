import { useState } from 'react';

// The steps of learning a page that are ticked off: only for this visit, and kept while the panel
// or the sheet that lists them comes and goes.
export function useMethodTicks() {
  const [ticked, setTicked] = useState(() => new Set());
  const toggle = (i) => setTicked((prev) => {
    const next = new Set(prev);
    if (!next.delete(i)) next.add(i);
    return next;
  });
  return { ticked, toggle };
}
