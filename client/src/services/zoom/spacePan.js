import { listen } from '../../utils/listen';
import { isTyping } from '../../utils/mushafDom';

const isSpace = (e) => e.code === 'Space' || e.key === ' ';

// HOLDING SPACE and dragging pans the page: the hand tool of every document viewer. A plain drag on the page
// already means something else (a run of verses, a stroke, a reveal, a swipe). While Space is held the pan
// owns the pointer outright, caught on the window before anything else sees it, so it can never start one of
// those as well.
//
//   isAllowed()   whether there is anything to pan
export const watchSpacePan = (scroller, isAllowed) => {
  let isHeld = false;
  let pan = null;         // { pointerId, x, y, left, top } from where it was pressed
  let skipsClick = false; // the click that ends it
  const show = () => {
    const mode = pan ? 'active' : 'ready';
    if (pan || isHeld) scroller.setAttribute('data-panning', mode);
    else scroller.removeAttribute('data-panning');
  };
  const isOurs = (e) => pan?.pointerId === e.pointerId;
  const spend = (e) => { e.preventDefault(); e.stopPropagation(); };

  const onKeyDown = (e) => {
    if (!isSpace(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    // Only with the pointer over the page, and never while typing.
    if (!isHeld && !(isAllowed() && scroller.matches(':hover') && !isTyping(e.target))) return;
    e.preventDefault(); // no scroll of the window, and no click on the button that has the focus
    isHeld = true;
    show();
  };
  const onKeyUp = (e) => {
    if (!isSpace(e) || !isHeld) return;
    e.preventDefault();
    isHeld = false;
    show();
  };
  const onPointerDown = (e) => {
    if (!isHeld || e.button !== 0 || !scroller.contains(e.target)) return;
    spend(e);
    pan = { pointerId: e.pointerId, x: e.clientX, y: e.clientY, left: scroller.scrollLeft, top: scroller.scrollTop };
    show();
  };
  const onPointerMove = (e) => {
    if (!isOurs(e)) return;
    e.stopPropagation();
    scroller.scrollTo({ left: pan.left - (e.clientX - pan.x), top: pan.top - (e.clientY - pan.y), behavior: 'instant' });
  };
  const onPointerUp = (e) => {
    if (!isOurs(e)) return;
    e.stopPropagation();
    pan = null;
    skipsClick = true;
    show();
  };
  const onClick = (e) => {
    if (!skipsClick) return;
    skipsClick = false;
    spend(e);
  };

  const stopCapturing = listen(window, {
    keydown: onKeyDown,
    keyup: onKeyUp,
    pointerdown: onPointerDown,
    pointermove: onPointerMove,
    pointerup: onPointerUp,
    pointercancel: onPointerUp,
    click: onClick,
  }, true);
  // The window itself has lost the focus, and with it the keyup.
  const stopListening = listen(window, { blur: () => { isHeld = false; pan = null; show(); } });
  return () => { stopCapturing(); stopListening(); };
};
