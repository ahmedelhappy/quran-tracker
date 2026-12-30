import { useLayoutEffect } from 'react';

const FONT_PX = 32; // of a line on the page's fixed canvas (.mushaf-line, index.css)
const FONT_WAIT_MS = 3000;

// Until the page's font can be used: it is measured with it.
const fontIsIn = async (fontFamily, isGone) => {
  const face = `${FONT_PX}px "${fontFamily}"`;
  const until = Date.now() + FONT_WAIT_MS;
  try {
    while (fontFamily && !document.fonts.check(face) && Date.now() < until && !isGone()) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    await document.fonts.ready;
  } catch { /* measured anyway */ }
};

const fit = (line) => {
  line.style.fontSize = '';
  const words = [...line.querySelectorAll('.mushaf-word')].map((word) => word.getBoundingClientRect());
  if (!words.length) return;
  const needed = Math.max(...words.map(({ right }) => right)) - Math.min(...words.map(({ left }) => left));
  const { width } = line.getBoundingClientRect(); // the canvas's own, scaled
  if (needed > width + 0.5) line.style.fontSize = `${((FONT_PX * width) / needed).toFixed(2)}px`;
};

// A safety net: the canvas is as wide as every *normal* line of the print, but a few are wider (one on
// page 443), and those alone are drawn smaller, once the page's font is in.
export function useFittedLines(rootRef, pageData, fontFamily) {
  useLayoutEffect(() => {
    let isGone = false;
    fontIsIn(fontFamily, () => isGone).then(() => requestAnimationFrame(() => {
      if (!isGone) rootRef.current?.querySelectorAll('.mushaf-line').forEach(fit);
    }));
    return () => { isGone = true; };
  }, [rootRef, pageData, fontFamily]);
}
