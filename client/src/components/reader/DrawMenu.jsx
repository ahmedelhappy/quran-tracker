import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { useReaderContext } from '../../hooks/reader/readerContext';
import DrawTools from './DrawTools';

const GAP = 6;
const MARGIN = 8;

// The drawing tools, tied to the reader's drawing.
export function DrawingTools({ docked = false }) {
  const { drawing, history } = useReaderContext();
  return (
    <DrawTools
      docked={docked}
      tool={drawing.tool}
      onTool={drawing.pressTool}
      color={drawing.color}
      onColor={drawing.pressColor}
      canUndo={history.canUndo}
      canRedo={history.canRedo}
      canClear={drawing.canClear}
      onUndo={() => history.run('undo')}
      onRedo={() => history.run('redo')}
      onClear={drawing.askToClear}
      onDone={() => drawing.stop()}
    />
  );
}

// Under the button and centred on it, above it when there is no room below, inside the window.
const placeAt = (button, { offsetWidth: width, offsetHeight: height }) => {
  const { top, bottom, left, width: buttonWidth } = button.getBoundingClientRect();
  const below = bottom + GAP;
  return {
    top: below + height > window.innerHeight - MARGIN ? Math.max(MARGIN, top - GAP - height) : below,
    left: Math.min(Math.max(left + buttonWidth / 2 - width / 2, MARGIN), window.innerWidth - width - MARGIN),
  };
};

// The tools on a computer: they hang under the page's pencil. Folding them does NOT stop drawing:
// the page keeps taking strokes, and the pencil brings them back.
export default function DrawMenu() {
  const { drawing: { anchor, pencilRef, foldTools } } = useReaderContext();
  const ref = useRef(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  const place = useCallback(() => {
    if (!pencilRef.current || !ref.current) return;
    const next = placeAt(pencilRef.current, ref.current);
    // Most scrolls don't move the button: the same object keeps React from drawing again (M-10).
    setPosition((prev) => (prev.top === next.top && prev.left === next.left ? prev : next));
  }, [pencilRef]);
  useLayoutEffect(() => {
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [place, anchor]);

  // A press anywhere else folds them. In the capture phase and never cancelled, so the very stroke
  // that folds them still lands on the page.
  const foldFrom = useEffectEvent((e) => {
    // The pencil decides for itself: folding here would turn its "stop" into "bring them back".
    if (!ref.current.contains(e.target) && !pencilRef.current?.contains(e.target)) foldTools();
  });
  useEffect(() => {
    const listener = (e) => foldFrom(e);
    document.addEventListener('pointerdown', listener, true);
    return () => document.removeEventListener('pointerdown', listener, true);
  }, []);

  return (
    <div
      ref={ref}
      data-testid="draw-menu"
      data-keeps-selection
      style={position}
      className="fixed z-40 bg-surface rounded-2xl border border-line shadow-float p-2 flex flex-col gap-1.5 select-none"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <DrawingTools />
    </div>
  );
}
