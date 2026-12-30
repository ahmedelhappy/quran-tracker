import { useEffect } from 'react';
import { boxAround, bringInto, centreInto, nudgeInto } from '../../utils/inSight';
import { wordsOfVerse } from '../../utils/mushafDom';
import { paneOf } from '../../utils/pageAnchor';

const PAD = 12;
const ZOOMED_PAD = 24;

// The part of the window between the bars that float over the page.
const roomBetween = (above, below) => ({
  start: (above?.getBoundingClientRect().bottom ?? 0) + PAD,
  end: (below?.getBoundingClientRect().top ?? window.innerHeight) - PAD,
});
const across = ({ left, right }) => ({ start: left, end: right });
const down = ({ top, bottom }) => ({ start: top, end: bottom });

// Scrolls what the reader is with into sight, and leaves alone what is there already: a verse that
// was tapped never jumps.
//
//   recitedKey   the verse being recited
//   pickedKey    the picked verse
//   hit          the search's occurrence being looked at, as a string that changes with it
//   drawn        the pages on screen: what was looked for may only just have been drawn
export function useKeepInSight({ stage, recitedKey, pickedKey, hit, drawn, isWide, reduceMotion }) {
  const { viewportRef, scrollerRef, barRef, findBarRef, isZoomed } = stage;
  const behavior = reduceMotion ? 'instant' : 'smooth';

  // On a zoomed page the recitation, or stepping from verse to verse, can move off the part shown. A verse
  // too big for that shows where it begins: its top line, at the right-hand end.
  const leading = recitedKey ?? pickedKey;
  useEffect(() => {
    const words = leading && isZoomed() ? wordsOfVerse(viewportRef.current, leading) : [];
    if (!words.length) return;
    const box = boxAround(words);
    const first = words[0].getBoundingClientRect();
    const pane = paneOf(scrollerRef.current);
    const left = bringInto(across(box), {
      start: pane.left + ZOOMED_PAD, end: pane.right - ZOOMED_PAD,
    }, { lead: first.right, side: 'end' });
    const top = bringInto(down(box), {
      start: Math.max(pane.top, 0) + ZOOMED_PAD, end: Math.min(pane.bottom, window.innerHeight) - ZOOMED_PAD,
    }, { lead: first.top, side: 'start' });
    if (Math.abs(left) >= 1 || Math.abs(top) >= 1) scrollerRef.current.scrollBy({ left, top, behavior });
  }, [leading, drawn, isZoomed, behavior, viewportRef, scrollerRef]);

  // Below lg the page can be taller than the window, and the bar covers what is at its bottom.
  const shown = pickedKey ?? recitedKey;
  useEffect(() => {
    if (isWide || !shown || isZoomed()) return;
    const words = wordsOfVerse(viewportRef.current, shown);
    if (!words.length) return;
    const by = nudgeInto(down(boxAround(words)), roomBetween(null, barRef.current));
    if (by) window.scrollBy({ top: by, behavior });
  }, [shown, drawn, isWide, isZoomed, behavior, viewportRef, barRef]);

  // The search's hit. After the verse above, so that in a long verse the hit itself wins. Zoomed,
  // the page is panned; fitted, a page taller than a phone's window scrolls with it.
  useEffect(() => {
    const words = hit ? [...viewportRef.current.querySelectorAll('.mushaf-word.is-search-current')] : [];
    if (!words.length) return; // its page is still on the way
    const box = boxAround(words);
    const room = roomBetween(findBarRef.current, barRef.current);
    if (!isZoomed()) {
      const by = centreInto(down(box), room);
      if (by) window.scrollBy({ top: by, behavior });
      return;
    }
    const pane = scrollerRef.current.getBoundingClientRect();
    const top = centreInto(down(box), {
      start: Math.max(room.start, pane.top + PAD), end: Math.min(room.end, pane.bottom - PAD),
    });
    const left = centreInto(across(box), { start: pane.left + PAD, end: pane.right - PAD });
    if (left || top) scrollerRef.current.scrollBy({ left, top, behavior });
  }, [hit, drawn, isZoomed, behavior, viewportRef, scrollerRef, barRef, findBarRef]);
}
