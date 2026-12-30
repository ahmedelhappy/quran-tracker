import { useEffect, useState } from 'react';
import { listen } from '../utils/listen';
import { useMediaQuery } from './useMediaQuery';

const IDLE_MS = 2750;
const REACH = 60;       // px from the top of the window that count as reaching for the bar
const WHEEL_SPENT = 60; // px of a scroll that go to the bar

const isAtTop = () => window.scrollY <= 0;

// The first bit of a scroll goes to the bar: down, it puts it away before the page moves; up at the top of the
// page, it brings it back. That is what people expect of a bar that hides, and it works on a page with nothing
// to scroll too, where hiding by the direction of the scroll never would.
const wheelToBar = (bar) => {
  let spent = 0;
  return (e) => {
    // Not a scroll at all: the browser's zoom, which a trackpad's pinch arrives as too. Swallowing it left the
    // reader with no way to zoom the site, which people rely on.
    if (e.ctrlKey || e.metaKey) return;
    // Panels and lists do their own scrolling.
    if (e.target.closest?.('[data-testid="tafsir-panel"], aside, [data-scrolls]')) return;
    const isForBar = bar.isHidden() ? e.deltaY < 0 && isAtTop() : e.deltaY > 0;
    if (!isForBar) { spent = 0; return; }
    e.preventDefault();
    spent += Math.abs(e.deltaY);
    if (spent < WHEEL_SPENT) return;
    spent = 0;
    if (bar.isHidden()) bar.show(); else bar.hide();
  };
};

// Hides a bar at the top of the window once the reader has been still for a while, and brings it straight back
// when they reach for it. By time rather than by the direction of the scroll: the reader's page is sized to fit
// the window, so there is normally nothing to scroll.
//
// It comes back
//   - with the pointer, or a touch, in the top of the window, but ONLY while the page is scrolled to its very
//     top: further down that is content being read, and a bar that drops over it whenever the pointer strays up
//     there is in the way. From there the way back is to scroll up;
//   - when the keyboard's focus enters it, so that Tab can always reach it;
//   - with Escape.
//
// Never while `holdOpen` (one of its own menus is open, a tour is on), and never on a device without hover,
// where there is no cheap way to get it back. On a touch screen with a mouse beside it the wheel alone is
// spent on it: cancelling the start of a touch would cost the page its native, coasting scroll, and it would
// fight the swipe that turns the page.
//
// The caller moves the bar with a transform, never by changing the layout, which would make the page jump.
export function useIdleHide({ enabled, holdOpen }) {
  const canHover = useMediaQuery('(hover: hover)');
  const [isHidden, setIsHidden] = useState(false);
  const isOn = enabled && canHover && !holdOpen;

  useEffect(() => {
    if (!isOn) return undefined;
    let isAway = false;
    let timer = null;
    const set = (next) => { isAway = next; setIsHidden(next); };
    const bar = {
      isHidden: () => isAway,
      hide: () => set(true),
      show: () => { set(false); bar.waitForIdle(); },
      waitForIdle: () => {
        clearTimeout(timer);
        timer = setTimeout(bar.hide, IDLE_MS);
      },
    };
    const pointAt = (y) => (y <= REACH && isAtTop() ? bar.show() : bar.waitForIdle());

    const stops = [
      listen(window, {
        pointermove: (e) => pointAt(e.clientY),
        pointerdown: (e) => pointAt(e.clientY),
        touchstart: (e) => pointAt(e.touches[0].clientY),
        keydown: (e) => (e.key === 'Escape' ? bar.show() : bar.waitForIdle()),
      }, { passive: true }),
      listen(window, { wheel: wheelToBar(bar) }, { passive: false }),
      listen(document, { focusin: (e) => { if (e.target.closest?.('header')) bar.show(); } }),
    ];
    bar.waitForIdle();
    return () => {
      clearTimeout(timer);
      stops.forEach((stop) => stop());
      setIsHidden(false); // it starts in sight the next time
    };
  }, [isOn]);

  return isOn && isHidden;
}
