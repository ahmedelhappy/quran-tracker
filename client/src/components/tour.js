import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { rememberTourTarget, tidyTourTarget, releaseTourTarget, tidyTourPopover } from './tourAria';

// The guided tours' one setup, on driver.js (dashboardTour.js and libraryTour.js
// hold the steps). driver.js handles the overlay cut-out, scroll-into-view, the
// keyboard (Escape), overlay-click-to-skip and a close button on every step, so a
// tour can be left at any point. The popover is appended to <body>, so its text
// and button order follow `dir` from <html>; the `.qt-tour` rules in index.css
// mirror its arrow and close button and dress it like the app.

// A target that exists AND is laid out (has box geometry). `display:none` elements
// still match querySelector but report no client rects — e.g. a control that only
// a wide screen has. Such steps are skipped, so a tour never spotlights an empty
// rectangle.
const isVisible = (el) => !!el && el.getClientRects().length > 0;
export const hasTarget = (sel) => isVisible(document.querySelector(sel));

// Keep the highlighted target centered in the viewport so driver measures the popover
// against on-screen geometry — no manual scrolling needed. Two parts:
//
//  1. driver's built-in scroll honours the page's `scroll-behavior: smooth`
//     (index.css), so it would place the popover while that scroll is still animating,
//     against stale coordinates (the spotlight lands off its target; a manual nudge
//     "fixes" it). An INSTANT jump in `onHighlightStarted` (which runs BEFORE driver
//     scrolls and before it places the popover) ignores scroll-behavior and makes
//     driver's own scroll a no-op, so the two never fight.
//  2. driver adds `.driver-active-element` to the target AFTER onHighlightStarted, and
//     driver.css forces `overflow:hidden` on that element's parent, which un-sticks a
//     `position:sticky` target; hence once more on the next frame.
const centerTarget = (el) => {
  if (!el) return;
  el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  requestAnimationFrame(() => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
};

// driver positions the popover during the highlight transition — for the first step,
// before the next-frame re-center above. Re-place it once the target has settled so it
// sits against the final on-screen geometry. Guarded: the tour may be gone by then.
const refreshPopover = (tour) => {
  requestAnimationFrame(() => { try { tour.refresh(); } catch { /* tour torn down */ } });
};

/**
 * Runs a tour. `steps`: [{ sel, title, body, side, align }], the texts already
 * translated; one that is not on screen is left out.
 *
 * Anchor a step to something SMALL (a button, a heading row), never a tall
 * wrapper: the popover then sits right beside it. driver.js positions by physical
 * left/right and is not `dir`-aware; checked against the real RTL layout, physical
 * alignment already lands each popover beside its element, so side/align are not
 * mirrored for Arabic (doing that pushed them off their targets).
 *
 * @returns the driver instance (so the caller can destroy it on unmount), or
 *          `undefined` when none of the targets is there.
 */
export function startTour({ t, steps, onDone }) {
  const present = steps.filter(({ sel }) => hasTarget(sel));
  if (present.length === 0) { onDone?.(); return undefined; }
  // One step is a hint, not a walk: no counter, no Back, and the button says so.
  const single = steps.length === 1;
  // The theme as applied (ThemeContext toggles this class, "auto" included). A
  // translucent tint blends into the dark page, so dark gets a solid, more opaque one.
  const isDark = document.documentElement.classList.contains('dark');

  const tour = driver({
    showProgress: !single,
    showButtons: single ? ['next', 'close'] : ['next', 'previous', 'close'],
    allowClose: true,
    overlayColor: isDark ? 'rgb(0, 0, 0)' : 'rgb(16, 32, 24)',
    overlayOpacity: isDark ? 0.8 : 0.55,
    stagePadding: 6,
    stageRadius: 12,
    popoverClass: 'qt-tour',
    nextBtnText: t('tour.next'),
    prevBtnText: t('tour.back'),
    doneBtnText: single ? t('tour.gotIt') : t('tour.done'),
    progressText: t('tour.progress'),
    steps: present.map(({ sel, title, body, side, align }) => ({
      element: sel,
      popover: { title, description: body, side, align },
    })),
    onHighlightStarted: (el) => { rememberTourTarget(el); centerTarget(el); },
    onHighlighted: (el, _step, { driver: running }) => { tidyTourTarget(el); refreshPopover(running); },
    onDeselected: (el) => releaseTourTarget(el),
    onPopoverRender: (popover, { state }) => {
      // driver.js writes the counter's numbers itself, always in Western digits.
      if (!single) popover.progress.textContent = t('tour.progress', { current: (state.activeIndex ?? 0) + 1, total: present.length });
      popover.closeButton.setAttribute('aria-label', t('common.close')); // "Close" in every language otherwise
      tidyTourPopover(popover);
      // driver.js puts focus on the first button, which is Close: Enter, pressed to go
      // on, ended the tour. It goes to the button that goes on.
      requestAnimationFrame(() => popover.nextButton.focus({ preventScroll: true }));
    },
    onDestroyed: () => { onDone?.(); },
  });
  tour.drive();
  return tour;
}
