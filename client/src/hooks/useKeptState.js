import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const kept = new Map();

// useState for how a page is being looked at (which tab, a list unfolded), still there
// when the reader comes Back to it. It belongs to the entry in the browser's history,
// so opening the page again from a link starts clean. Needs a router above it.
export const useKeptState = (name, initial) => {
  const id = `${useLocation().key}:${name}`;
  const [value, setValue] = useState(() => (kept.has(id) ? kept.get(id) : initial));
  useEffect(() => { kept.set(id, value); }, [id, value]);
  return [value, setValue];
};
