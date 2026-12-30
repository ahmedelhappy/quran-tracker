import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

// How far down each entry of the history was when it was left (location.key → px).
const places = new Map();

// Puts the page back where it was left. It fills in as its data arrives, so this keeps
// at it until the page is tall enough, or the reader moves it themselves.
const returnTo = (top) => {
  const go = () => window.scrollTo({ top, left: 0, behavior: 'instant' });
  const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const grows = new ResizeObserver(() => { go(); if (Math.abs(window.scrollY - top) < 2) stop(); });
  const tooLate = setTimeout(() => stop(), 5000);
  const stop = () => {
    grows.disconnect();
    clearTimeout(tooLate);
    moves.forEach((type) => window.removeEventListener(type, stop, true));
  };
  moves.forEach((type) => window.addEventListener(type, stop, { capture: true, passive: true }));
  go();
  grows.observe(document.body);
  return stop;
};

// Focus goes to the new page's heading, so a screen reader says where it has landed
// and Tab goes on from there. False while there is no page to land on yet.
const arrive = () => {
  const main = document.getElementById('main-content');
  // The page being left can still be in the document, hidden, while the next one loads.
  if (!main || main.checkVisibility?.() === false) return false;
  const { activeElement } = document;
  // A page that has already put focus somewhere (a dialog, a tour) keeps it there.
  if (!activeElement || activeElement === document.body) {
    const heading = main.querySelector('h1') ?? main;
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
  }
  return true;
};

// What a browser does when a link opens a page, and a single-page app has to do for
// itself: a new page starts at its top, Back returns to where the page was left, and
// the keyboard follows. Only a change of PAGE counts: the reader moves around the
// Library with ?page=…, and taking the scroll and the focus on every turn would fight
// them.
export default function NewPage() {
  const { pathname, key } = useLocation();
  const isBack = useNavigationType() === 'POP';
  const shown = useRef(pathname);

  // Both before the browser can report a scroll of the new page, which would overwrite
  // the place to go back to.
  useLayoutEffect(() => {
    if (shown.current === pathname) return undefined; // the page the app opened on
    shown.current = pathname;
    const top = isBack ? places.get(key) : 0;
    if (top) return returnTo(top);
    // At once: a new page has appeared, this is no journey across the old one.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    return undefined;
  }, [pathname, key, isBack]);
  useLayoutEffect(() => {
    const note = () => places.set(key, window.scrollY);
    window.addEventListener('scroll', note, { passive: true });
    return () => window.removeEventListener('scroll', note);
  }, [key]);

  // The link that was pressed is gone with the page it was on, and the browser would
  // drop focus to the top of the document without a word.
  useEffect(() => {
    // Nobody has touched the app yet: this is the page it opened on.
    if (navigator.userActivation?.hasBeenActive === false) return undefined;
    if (arrive()) return undefined;
    // Its code may still be on the way.
    const watch = new MutationObserver(() => { if (arrive()) watch.disconnect(); });
    watch.observe(document.body, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, [pathname]);

  return null;
}
