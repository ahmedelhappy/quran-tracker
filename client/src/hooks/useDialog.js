import { useCallback, useEffect, useId, useRef } from 'react';
import { keepTabInside } from '../utils/focusable';
import { inertOutside } from '../utils/inertOutside';
import { listen } from '../utils/listen';

// Everything a keyboard or screen-reader user needs from a dialog, in one place (M-12). ConfirmModal got this
// right first; every other modal, sheet and panel now shares the same behaviour instead of a copy of it:
//
//   - the focus moves INTO the dialog when it opens (`initialFocusRef`, else the first element marked
//     `data-autofocus`, else the dialog itself);
//   - Tab and Shift+Tab go around inside a modal dialog;
//   - Escape closes it, unless something inside it already used that Escape (a combobox clearing itself calls
//     preventDefault);
//   - keys pressed inside a modal never reach the page's own shortcuts (the Library turns pages on the arrow
//     keys, which must not happen behind a dialog);
//   - a modal dialog makes everything else `inert` while it is open;
//   - the focus goes back to whatever opened it when it closes.
//
// Usage: spread `dialogProps` on the element that holds the dialog's content (it carries the ref, the role and
// the key handling) and put `titleId` on its heading. A backdrop is a sibling of that element: mark it
// `data-dialog-keep`, or it would be put to sleep with the rest and take no click.
//
//   modal           false for a panel that sits beside the page (the assistant, the tafsir column on a wide
//                   screen): it still takes the focus, closes on Escape and hands the focus back, but traps
//                   nothing and leaves the page usable
//   returnFocus()   where the focus goes on closing when it should not simply go back to what had it: a
//                   launcher that is unmounted while its panel is up, say. Asked on closing, once that element
//                   is back.
//   fallbackFocus() where it goes when the opener is gone (a popover's button that folded away meanwhile).
//                   Asked on closing too.
export function useDialog({
  open, onClose, modal = true, role = 'dialog', initialFocusRef, returnFocus, fallbackFocus, onKeyDown,
}) {
  const ref = useRef(null);
  const titleId = useId();
  // Read through a ref, so that a parent passing a fresh function each time doesn't run the open/close effect
  // again (which would steal the focus back with every render).
  const live = useRef({});
  useEffect(() => { live.current = { onClose, returnFocus, fallbackFocus, initialFocusRef, onKeyDown }; });

  // Kept in a ref so that closing can wake the page BEFORE handing the focus back: an inert opener can't take it.
  const wakePage = useRef(null);
  const setPageAsleep = useCallback((isAsleep) => {
    if (isAsleep && !wakePage.current && ref.current) wakePage.current = inertOutside(ref.current);
    if (!isAsleep && wakePage.current) { wakePage.current(); wakePage.current = null; }
  }, []);

  // The focus goes in on opening, and back out on closing. By `open` alone: a panel that turns modal or not
  // while it stays open (a sheet on a phone, a column on a wide screen, across a resize) keeps the reader's
  // place.
  useEffect(() => {
    const el = ref.current;
    if (!open || !el) return undefined;
    const opener = document.activeElement;
    const target = live.current.initialFocusRef?.current ?? el.querySelector('[data-autofocus]') ?? el;
    // An element of the dialog that took the focus by itself (autoFocus) keeps it. No scrolling: a sheet that
    // slides in shouldn't pull the page under it.
    if (!el.contains(document.activeElement)) target.focus({ preventScroll: true });
    return () => {
      setPageAsleep(false);
      // The dialog is gone (or going): the focus fell to <body>, or is still on something inside it. It is
      // handed back, unless the reader has already put it somewhere else (clicked into the page beside a
      // panel).
      const active = document.activeElement;
      const isLost = !active || active === document.body || el.contains(active) || !active.isConnected;
      if (!isLost) return;
      const back = live.current.returnFocus?.()
        ?? (opener?.isConnected && opener !== document.body ? opener : live.current.fallbackFocus?.());
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [open, setPageAsleep]);

  // After the effect above, so that the opener was read before anything went to sleep; and again when a panel
  // turns modal or not while it stays open.
  useEffect(() => { if (open) setPageAsleep(modal); }, [open, modal, setPageAsleep]);
  // Never left behind by an unmount that skipped the closing.
  useEffect(() => () => setPageAsleep(false), [setPageAsleep]);

  const handleKeyDown = useCallback((e) => {
    live.current.onKeyDown?.(e);
    // Keys typed inside a modal belong to it. A panel beside the page leaves the page its keys (the arrows still
    // turn the mushaf from the tafsir column), all but Escape: it is spent here, and must not also run the
    // page's own chain of things that Escape closes.
    if (modal || e.key === 'Escape') e.stopPropagation();
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.preventDefault();
      live.current.onClose?.();
    } else if (e.key === 'Tab' && modal) {
      keepTabInside(e, ref.current);
    }
  }, [modal]);

  // What had the focus inside can be gone the next moment (a form that folds away once it is sent), and the focus
  // falls to <body>, outside the dialog. A modal's keys are its own then too, or Escape and Tab would do nothing.
  // One that is asleep under another leaves them to that.
  useEffect(() => {
    if (!open || !modal) return undefined;
    const isMine = () => document.activeElement === document.body && !ref.current?.closest('[inert]');
    return listen(document, { keydown: (e) => { if (isMine()) handleKeyDown(e); } });
  }, [open, modal, handleKeyDown]);

  return {
    ref,
    titleId,
    dialogProps: {
      ref,
      role,
      'aria-modal': modal ? 'true' : undefined,
      'aria-labelledby': titleId,
      tabIndex: -1,
      onKeyDown: handleKeyDown,
    },
  };
}
