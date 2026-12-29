import { useEffect, useEffectEvent } from 'react';
import { DRAW_TOOLS } from '../../components/reader/options';
import { isModalUp, isTyping } from '../../utils/mushafDom';
import { isShortcutKey, singleKeyShortcutsOn } from '../../utils/shortcutKeys';

const NOTHING = () => {};

// A tool's letter or its number.
const toolOf = (e) => DRAW_TOOLS.find((tool) => isShortcutKey(e, tool.key) || isShortcutKey(e, tool.num))?.k;

// The reader's keyboard. Letters, digits and "/" match the PHYSICAL key as well as the character,
// so they work on any layout, and they are the ones a reader can turn off (WCAG 2.1.4; read on
// every press, so that the switch in Settings works at once). See utils/shortcutKeys.js.
//
//   / or Ctrl+K           search; F3 and Shift+F3 step through what it found
//   Ctrl+Z, Ctrl+Shift+Z  undo and redo (also Ctrl+Alt+Z, Ctrl+Y)
//   P H E T, or 1 to 4    a drawing tool, turning drawing on
//   S (or F)              the side panel
//   arrows, Page Up/Down  turn the page, also while drawing: a run of pages can be marked in one go
//   Escape                puts the top-most layer away, one at a time
export function useReaderKeys({
  tour, signedIn, layout, nav, stage, search, history, drawing, picking, selection, tafsir, note,
}) {
  // Each of these answers what the key does, or nothing when it is not for it.
  const searchKey = (e, { withCtrl, alone }) => {
    if (alone && isShortcutKey(e, '/')) return search.open;
    if (withCtrl && !e.altKey && !e.shiftKey && isShortcutKey(e, 'k')) return search.open;
    if (e.key === 'F3' && search.find) return () => search.step(e.shiftKey ? -1 : 1);
    return null;
  };
  // In and out of drawing: one history holds the strokes and the verses' marks.
  const historyKey = (e, { withCtrl }) => {
    if (!withCtrl || !signedIn) return null;
    const isZ = isShortcutKey(e, 'z');
    if (isZ && !e.altKey && !e.shiftKey) return () => history.run('undo');
    return isZ || isShortcutKey(e, 'y') ? () => history.run('redo') : null;
  };
  // Drawing on, the tool's key does what its button does. A held key must not run through that.
  const toolKey = (e, { alone }) => {
    const tool = alone && toolOf(e);
    if (!tool) return null;
    if (e.repeat) return NOTHING;
    return () => (drawing.isOn ? drawing.pressToolKey(tool) : drawing.startWith(tool));
  };
  const panelKey = (e, { alone }) =>
    (alone && !drawing.isOn && (isShortcutKey(e, 's') || isShortcutKey(e, 'f')) ? layout.togglePanel : null);
  // On a zoomed page the arrows pan along the line first, and turn once the page is against that
  // edge, as a swipe does: a line at 2x is wider than the window (M-12).
  const turnKey = (e) => ({
    ArrowLeft: () => { if (!stage.pan(-1)) nav.goNext(); },
    ArrowRight: () => { if (!stage.pan(1)) nav.goPrev(); },
    PageDown: nav.goNext,
    PageUp: nav.goPrev,
  })[e.key];

  // The most passing layers go first.
  const escape = () => {
    if (drawing.isOn) {
      if (drawing.toolsOpen && layout.isWide) drawing.foldTools();
      else if (!picking.leaveActions()) drawing.stop();
      return;
    }
    if (layout.isWide && layout.sheet === 'audio') layout.closeSheet();
    else if (search.find) search.end();
    else if (tafsir.isOpen) tafsir.close();
    else if (note.sheet) (note.isDirty ? note.hold : note.dismiss)();
    else if (picking.leaveActions()) return;
    else if (selection.verseKey != null) selection.setVerseKey(null);
    else selection.setSpan(null);
  };

  const onKeyDown = useEffectEvent((e) => {
    // A modal dialog owns the keyboard. Keys pressed inside one never get here (useDialog); this is
    // for the rest, when focus fell to <body> while it is up (M-12).
    if (tour.owns() || isModalUp() || isTyping(e.target)) return;
    if (e.key === 'Escape') {
      if (drawing.isOn) e.preventDefault();
      escape();
      return;
    }
    const withCtrl = e.ctrlKey || e.metaKey;
    const held = { withCtrl, alone: !withCtrl && !e.altKey && singleKeyShortcutsOn() };
    const action = searchKey(e, held) ?? historyKey(e, held) ?? toolKey(e, held) ?? panelKey(e, held) ?? turnKey(e);
    if (!action) return;
    e.preventDefault();
    action();
  });
  useEffect(() => {
    const listener = (e) => onKeyDown(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);
}
