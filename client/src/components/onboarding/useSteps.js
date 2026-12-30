import { useEffect, useRef, useState } from 'react';

// A form in steps, one on screen at a time. A step is a page of its own: it starts at its top, with the focus on
// its title (`titleRef`), so that a screen reader hears where it is and Tab goes on from there.
export function useSteps() {
  const [step, goTo] = useState(1);
  const titleRef = useRef(null);
  const shownRef = useRef(1);
  useEffect(() => {
    if (shownRef.current === step) return;
    shownRef.current = step;
    window.scrollTo({ top: 0, behavior: 'instant' });
    titleRef.current?.focus({ preventScroll: true });
  }, [step]);
  return { step, goTo, titleRef };
}
