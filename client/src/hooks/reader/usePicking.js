import { useEffect, useEffectEvent, useState } from 'react';
import { isInkLayer, isModalUp, positionOf, verseButton, verseOf, wordAt } from '../../utils/mushafDom';
import { storage } from '../../utils/safeStorage';
import { hideModeStep, isSecondaryPress } from '../../utils/selfTestCycle';
import { keyOfOrd, ordOfKey } from '../../utils/verseIndex';

// "Clicking off the verse" has to mean clicking EMPTY SPACE. Reaching for a panel, the bar or any
// control is doing something WITH the verse that is picked, and losing it there made the panels
// almost unusable. A press on any of these keeps the pick.
const KEEPS_PICK = [
  'button', 'a', 'input', 'select', 'textarea', 'label',
  '[role="button"]', '[role="separator"]', '[contenteditable="true"]',
  'aside', 'header', '[data-keeps-selection]',
].join(', ');

// The gestures that pick a verse, bring its actions up, and let go of it.
//
//   tap           a click or a tap: picks the verse, and its actions are in the bar. On the picked
//                 verse it puts the menu away if it is up, and otherwise lets go.
//   showActions   a right-click, or a finger held on the verse: picks it and opens the menu there.
//   secondary     the same through the ink, while drawing (undefined: the press does nothing).
export function usePicking({ selection, menu, menuShown, marking, selfTest, isDrawing, isWide, noteRead }) {
  const { verseKey, setVerseKey, span, setSpan, menuOpen, setMenuOpen, clear } = selection;

  // Until a verse was tapped once, a line above the page says that it can be.
  const [knowsTap, setKnowsTap] = useState(() => storage.get('seenVerseTapCue') === '1');
  const learnTap = () => {
    setKnowsTap(true);
    storage.set('seenVerseTapCue', '1');
  };

  const tap = (key) => {
    noteRead();
    if (marking.on) { marking.tap(key); return; } // picking the two ends of a run owns the taps
    setSpan(null);
    if (key !== verseKey) {
      setMenuOpen(false);
      setVerseKey(key);
      learnTap();
    } else if (isWide && menuOpen) setMenuOpen(false);
    else setVerseKey(null);
  };

  // Inside a picked span the press is about the whole span, which stays as it is; anywhere else
  // the verse takes its place. Asking twice keeps the menu up: this is no toggle.
  const showActions = (key) => {
    if (marking.on) return;
    noteRead();
    menu.ask();
    learnTap();
    const ord = ordOfKey(key);
    const inSpan = span && ord >= span.startOrd && ord <= span.endOrd;
    setVerseKey(inSpan ? null : key);
    setSpan(inSpan ? { ...span, actions: true } : null);
    setMenuOpen(true);
  };
  // Enter on the picked verse (M-12).
  const showActionsFromKey = (key, el) => {
    menu.askFrom(el);
    showActions(key);
  };

  // While drawing, the ink covers the words, so a plain press can never reach them. The right
  // button, which never draws, reaches through to the word under it: for its actions, or, with the
  // hide-all self-test on, for the same reveal, pick, hide a plain click does. The other self-test
  // has no use for it.
  const showActionsAt = (x, y) => {
    const word = wordAt(x, y);
    if (!word) return;
    menu.pressedAt(x, y);
    showActions(verseOf(word));
  };
  const testVerseAt = (x, y) => {
    const word = wordAt(x, y);
    if (!word) return;
    const key = verseOf(word);
    const step = hideModeStep({ concealed: selfTest.isConcealed(key, positionOf(word)), selected: key === verseKey });
    if (step === 'reveal') selfTest.revealVerse(key);
    else if (step === 'hide') selfTest.hideVerse(key);
    else tap(key);
  };
  const isTestingInk = isDrawing && selfTest.style === 'hide';
  const throughInk = { off: showActionsAt, hide: testVerseAt, cover: undefined }[selfTest.style];

  // Focus that was in the actions goes back to the verse they belong to, not to <body> (M-12).
  const returnFocus = () => {
    const button = verseKey ?? keyOfOrd(span?.startOrd);
    requestAnimationFrame(() => verseButton(button)?.focus({ preventScroll: true }));
  };
  const close = () => {
    if (menu.hasFocus()) returnFocus();
    clear();
  };
  // Escape's first step: out of the actions, with the verse still picked. Answers whether there was
  // anything to leave.
  const leaveActions = () => {
    const inside = menu.hasFocus();
    if (!inside && !(isWide && menuOpen && (verseKey != null || span?.actions))) return false;
    setMenuOpen(false);
    if (inside) returnFocus();
    return true;
  };

  // A press on empty space puts the menu away, and the next one lets go of the pick. In the capture
  // phase and never cancelled, so whatever was pressed still gets the press.
  const isOffThePick = (e) => {
    if (menu.actionsRef.current?.contains(e.target)) return false;
    if (isModalUp()) return false; // a press on a sheet, or on its backdrop
    if (e.target.closest?.(`.mushaf-word, ${KEEPS_PICK}`)) return false; // a word's click decides for itself
    // Drawing during a self-test is working WITH the verse just checked: a stroke that dropped it
    // made the next right-click pick it again instead of hiding it. Otherwise a right-click on the
    // ink is the press that opens the actions.
    return !(isInkLayer(e.target) && (isTestingInk || (isDrawing && isSecondaryPress(e))));
  };
  const onPointerDown = useEffectEvent((e) => {
    if (!isOffThePick(e)) return;
    if (menuShown) setMenuOpen(false);
    else clear();
  });
  const hasPick = verseKey != null || span != null;
  useEffect(() => {
    if (!hasPick) return;
    const listener = (e) => onPointerDown(e);
    document.addEventListener('pointerdown', listener, true);
    return () => document.removeEventListener('pointerdown', listener, true);
  }, [hasPick]);

  return {
    knowsTap, tap, showActions, showActionsFromKey, close, leaveActions,
    secondary: isDrawing ? throughInk : undefined, isTestingInk,
  };
}
