import { useLayoutEffect, useRef } from 'react';

// The newest value of something, for code that runs later (a timer, a promise, a listener on
// the window) and must not act on the value from the render that scheduled it. The ref is
// current before any other effect of that render and before the reader can press anything.
export const useLatest = (value) => {
  const ref = useRef(value);
  useLayoutEffect(() => { ref.current = value; });
  return ref;
};
