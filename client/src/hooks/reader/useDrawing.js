import { useEffect, useRef, useState } from 'react';
import { useLatest } from '../useLatest';
import { useInk } from './useInk';

const PEN_WIDTH = 3;
const HIGHLIGHTER_WIDTH = 22;

// Drawing on the page. It covers every page on screen; `anchor` is the one whose pencil was
// pressed, where the tools hang, and null while drawing is off.
//
// On a computer the tools fold away as soon as the pen touches the page (DrawMenu); the pencil, or
// the tool's own button or key, brings them back or, with nothing left to fold, stops. A phone has
// them in its bar.
//
//   onStart()   the pick is let go, so that its actions can't come up over the ink, and the marks
//               are shown: drawing always shows what is being edited
export function useDrawing({
  signedIn, isWide, visiblePages, activePage, isMarking, annotations, history, noteRead, onStart,
}) {
  const [anchor, setAnchor] = useState(null);
  const [lastDrawn, setLastDrawn] = useState(null); // the page `clear` is about
  const [tool, setTool] = useState('pen');          // or 'highlighter', 'eraser', 'text'
  const [color, setColor] = useState('ink');
  const [toolsOpen, setToolsOpen] = useState(false);
  const [asking, setAsking] = useState(null);       // to confirm: 'clear', or 'leave' with ink that would not save
  const pencilRef = useRef(null);                   // the anchor's pencil
  const isOn = anchor != null;
  const { book, strokes } = useInk({ isOn, visiblePages, annotations, history });
  const target = lastDrawn ?? anchor;

  // Every change of the ink: strokes drawn, erased or cleared, undone or redone.
  const put = (page, next) => {
    book.draw(page, next);
    setLastDrawn(page);
  };
  const latest = useLatest({
    move: (page, next) => {
      if (!isOn || !visiblePages.includes(page)) return 'gone';
      put(page, next);
      return 'taken';
    },
  });
  const change = (page, next) => {
    const before = book.strokesOf(page);
    history.push({
      type: 'ink', page, take: (dir) => latest.current.move(page, dir === 'undo' ? before : next),
    });
    put(page, next);
  };

  const start = (page) => {
    if (!signedIn) return; // ink belongs to an account
    // Already on, from the other half of a spread: only the anchor moves. Starting over threw the
    // working copies away, with their unsaved ink.
    if (!isOn) {
      onStart();
      book.open();
    }
    setLastDrawn(page);
    setAnchor(page);
    setToolsOpen(true);
  };

  // Leaving saves first. When that fails the ink is only on screen, so drawing stays on (the save
  // is tried again) and the reader is asked whether to let it go: it used to be dropped silently.
  const stop = async ({ discard = false } = {}) => {
    if (discard) book.discard();
    else if (!(await book.flush())) { setAsking('leave'); return; }
    setAsking(null);
    setAnchor(null);
    setToolsOpen(false);
    setLastDrawn(null);
    history.drop((step) => step.type === 'ink'); // the marks' steps can still be undone
    annotations.load(visiblePages);
  };

  // A page turned while drawing: what is on the old pages is saved, and drawing goes on on the new
  // ones, so that a run of pages can be marked in one go.
  useEffect(() => {
    if (anchor == null || visiblePages.includes(anchor)) return;
    book.flush().finally(() => {
      setLastDrawn(visiblePages[0]);
      // Not when it was switched off while the save was on its way.
      setAnchor((page) => (page == null ? null : visiblePages[0]));
      setAsking((what) => (what === 'clear' ? null : what));
    });
  }, [visiblePages, anchor, book]);

  // The page's pencil.
  const pressPencil = (page) => {
    if (anchor !== page) start(page);
    else if (toolsOpen) stop();
    else setToolsOpen(true);
  };
  // A tool or a colour that is already in use means "yes, this one": the tools get out of the way.
  // Once they are folded, the same key stops drawing.
  const pressTool = (next) => {
    if (next !== tool) setTool(next);
    else if (toolsOpen && isWide) setToolsOpen(false);
    else stop();
  };
  const pressColor = (next) => {
    if (next === color) setToolsOpen(false);
    else setColor(next);
  };

  return {
    isOn, anchor, pencilRef, tool, color, toolsOpen, asking, strokes,
    // Only once the page's stored drawing is known: a stroke on an unknown page used to be saved
    // over ink the reader could not see yet.
    takesInk: (page) => strokes[page] !== undefined,
    width: tool === 'highlighter' ? HIGHLIGHTER_WIDTH : PEN_WIDTH,
    canClear: strokes[target]?.length > 0,
    draw: (page, next) => { noteRead(); change(page, next); },
    start,
    startWith: (next) => {
      if (isMarking || !signedIn) return;
      setTool(next);
      start(activePage);
    },
    stop,
    pressPencil,
    // In a phone's bar the tools cover nothing, so a press there only picks.
    pressTool: isWide ? pressTool : setTool,
    pressToolKey: pressTool,
    pressColor: isWide ? pressColor : setColor,
    foldTools: () => setToolsOpen(false),
    askToClear: () => setAsking('clear'),
    stopAsking: () => setAsking(null),
    clear: () => {
      if (target != null) change(target, []);
      setAsking(null);
    },
  };
}
