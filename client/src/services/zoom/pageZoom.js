import { listen } from '../../utils/listen';
import { anchorAt, driftOf, middleOf } from '../../utils/pageAnchor';
import { storage } from '../../utils/safeStorage';
import { clampZoom, stepFrom, ZOOM_MIN } from '../../utils/zoomLevel';
import { watchSpacePan } from './spacePan';
import { watchWheelZoom } from './wheelZoom';

const STORAGE_KEY = 'mushafZoom';
const TOO_SMALL_TO_SEE = 0.5; // px

// Zoom for the mushaf: a way out of "the page fits the window", which stays the default.
//
// HOW IT SCALES. Not with a transform. The page's size already comes from a cap in index.css
// (`--mushaf-fit-w`), and zoom multiplies that cap through `--mushaf-zoom`, so the page is really LAID OUT
// larger. Everything that hit-tests it (taps on words, the ink, drags, the turning edges) goes on working on
// real geometry, and the frame's fixed 576×852 space, which every overlay is kept in, scales with it.
//
// WHY IT IS NOT REACT STATE. A pinch brings dozens of events a second, and as state each would draw the whole
// reader again, both pages and every word. The level is written on the scroll box as a CSS variable instead,
// and only the zoom control hears of it (`subscribe`, `getLevel`).
//
// PANNING. A zoomed page is shown through a scroll box exactly as tall as the fitted card. It moves with
//   - the wheel or the trackpad, Shift+wheel sideways, and the scrollbars;
//   - one finger (native), to which the swipe that turns the page gives way;
//   - the arrows: ←/→ pan it, and turn the page only once it is against that edge (useReaderKeys); after a
//     click on the page the browser's own ↑/↓ scroll it; Page Up/Down always turn;
//   - Space held and a drag (spacePan.js).
export class PageZoom {
  constructor() {
    const saved = parseFloat(storage.get(STORAGE_KEY));
    this.level = Number.isFinite(saved) ? clampZoom(saved) : ZOOM_MIN;
    this.listeners = new Set();
    this.scroller = null; // the box the page is panned in
    this.viewport = null; // the page, or the two
    // The middle of the view, as a point on the page. It stays there when anything else changes a size.
    this.middle = null;
    // While the page is changing size because WE zoomed it: that is not to be corrected.
    this.isResizing = false;
    // Where our own last scroll left the box. Its event comes a frame later, possibly after the NEXT step is
    // laid out, and taking the middle then would take one that has drifted.
    this.ownScroll = null;

    // Bound, to be handed to React and to buttons as they are.
    this.subscribe = (listener) => {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    };
    this.getLevel = () => this.level;
    this.isZoomed = () => this.level > ZOOM_MIN;
    this.zoomIn = () => this.zoomTo(stepFrom(this.level, 1));
    this.zoomOut = () => this.zoomTo(stepFrom(this.level, -1));
    this.reset = () => this.zoomTo(ZOOM_MIN);
  }

  //   isBlocked()   the keys and drags on the page are someone else's now (a guided tour)
  attach(scroller, viewport, { isBlocked }) {
    Object.assign(this, { scroller, viewport });
    this.draw();
    const stops = [
      watchWheelZoom(this),
      watchSpacePan(scroller, () => this.isZoomed() && !isBlocked()),
      this.keepMiddle(),
    ];
    return () => stops.forEach((stop) => stop());
  }

  draw() {
    this.scroller.style.setProperty('--mushaf-zoom', String(this.level));
    // `data-scrolls` tells the navbar (useIdleHide) that this box scrolls by itself, so that a pan is never
    // spent on putting the bar away.
    for (const name of ['data-zoomed', 'data-scrolls']) this.scroller.toggleAttribute(name, this.isZoomed());
  }

  // Keeps the point of the page that is under `point` where it is; the middle of the view, unless another is
  // given. A gesture of many steps passes the `anchor` it took there when it began.
  zoomTo(wanted, point = middleOf(this.scroller), anchor = anchorAt(this.viewport, point)) {
    const level = clampZoom(wanted);
    if (level === this.level) return;
    this.level = level;
    // Observers run after this frame's layout. Two frames also cover a call from inside a frame's callback.
    this.isResizing = true;
    requestAnimationFrame(() => requestAnimationFrame(() => { this.isResizing = false; }));
    this.draw();
    if (anchor && this.isZoomed()) this.putBack(anchor, point);
    this.noteMiddle();
    storage.set(STORAGE_KEY, String(level));
    this.listeners.forEach((listener) => listener());
  }

  // Scrolls the point back to where it was. By how far it is off, which is the same sum in a left-to-right box
  // and a right-to-left one.
  putBack(anchor, point) {
    const { x, y } = driftOf(anchor, point);
    if (Math.abs(x) < TOO_SMALL_TO_SEE && Math.abs(y) < TOO_SMALL_TO_SEE) return;
    const { scroller } = this;
    this.scrollTo({ left: scroller.scrollLeft + x, top: scroller.scrollTop + y });
  }

  scrollTo(place) {
    const { scroller } = this;
    scroller.scrollTo({ ...place, behavior: 'instant' });
    this.ownScroll = { left: scroller.scrollLeft, top: scroller.scrollTop };
  }

  noteMiddle() {
    this.middle = this.isZoomed() ? anchorAt(this.viewport, middleOf(this.scroller)) : null;
  }

  // The window resized, the tafsir dragged wider, the side panel opened: the browser keeps the offsets within
  // bounds by itself, and this keeps the reader's place too.
  keepMiddle() {
    const { scroller, viewport } = this;
    const sizes = new ResizeObserver(() => {
      if (!this.isResizing && this.middle) this.putBack(this.middle, middleOf(scroller));
    });
    sizes.observe(scroller);
    sizes.observe(viewport);
    // A scroll the READER made moves the middle worth keeping; one of ours doesn't.
    const stopListening = listen(scroller, {
      scroll: () => {
        const own = this.ownScroll;
        this.ownScroll = null;
        const isOurs = own && own.left === scroller.scrollLeft && own.top === scroller.scrollTop;
        if (!isOurs) this.noteMiddle();
      },
    }, { passive: true });
    return () => { sizes.disconnect(); stopListening(); };
  }

  // A new page opens where a page is read from: its top, and its RIGHT edge. The mushaf is right-to-left
  // whatever the interface's language.
  toReadingStart() {
    if (!this.isZoomed()) return;
    const { scroller } = this;
    const isRtl = getComputedStyle(scroller).direction === 'rtl';
    this.scrollTo({ top: 0, left: isRtl ? 0 : scroller.scrollWidth });
    this.noteMiddle();
  }
}
