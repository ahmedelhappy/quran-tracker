import { useEffect, useState } from 'react';
import { adjacentAnnotatedPage } from '../../utils/readerNav';

const PULSE_MS = 2600; // the length of its animation

// Going from one marked page to the next. The page it lands on pulses once.
//   onJump()   with the marks hidden, the page would look empty: a jump that did nothing
export function useMarkedPages({ summary, visiblePages, goToPage, onJump }) {
  const [pulsing, setPulsing] = useState(null);
  useEffect(() => {
    if (pulsing == null) return;
    const id = setTimeout(() => setPulsing(null), PULSE_MS);
    return () => clearTimeout(id);
  }, [pulsing]);

  const jump = (page) => {
    onJump();
    setPulsing(page);
    goToPage(page);
  };
  return {
    pulsing,
    jump,
    // Around either end.
    step: (dir) => {
      const page = adjacentAnnotatedPage(summary.map((s) => s.pageNumber), visiblePages, dir);
      if (page != null) jump(page);
    },
  };
}
