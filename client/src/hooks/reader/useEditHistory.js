import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EditTimeline } from '../../services/editTimeline';
import { useToast } from '../useToast';

// Undo and redo (Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y, the drawing tools, and the toasts' Undo).
//
// A step knows how to go either way itself: `take(dir)` does it, for 'undo' or 'redo', and says
// how it went:
//   'taken'    done: it can now go the other way
//   'gone'     it means nothing any more (its page's ink was put away): go on to the one under it
//   'busy'     something is still being saved: nothing happens
//   'failed'   it stays where it is, and the presses waiting behind it are dropped
export function useEditHistory() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [can, setCan] = useState({ undo: false, redo: false });
  const [timeline] = useState(() => new EditTimeline(setCan));

  // Presses run strictly one after another: a mark's step waits for the network, and the stroke's
  // pressed after it must not jump the queue.
  const queueRef = useRef(Promise.resolve());
  const failuresRef = useRef(0);
  const run = useCallback((dir) => {
    const takeNext = async () => {
      for (let step = timeline.next(dir); step; step = timeline.next(dir)) {
        const outcome = await step.take(dir);
        if (outcome === 'failed') failuresRef.current += 1;
        if (outcome === 'taken') { timeline.took(dir, step); step.onTaken?.(dir); }
        if (outcome !== 'gone') return;
        timeline.drop((s) => s === step);
      }
    };
    const pressedAfter = failuresRef.current;
    queueRef.current = queueRef.current
      .then(() => (pressedAfter === failuresRef.current ? takeNext() : undefined))
      .catch(() => {});
  }, [timeline]);

  // A toast's button acts on ITS step, and only while that is still the latest one: reversed out of
  // order, the steps above it would point at states that no longer hold.
  const offer = (step, dir) => ({
    label: t(dir === 'undo' ? 'library.history.undo' : 'library.history.redo'),
    onClick: () => {
      if (timeline.next(dir) === step) run(dir);
      else showToast(t('library.history.notLatest'), 'info');
    },
  });

  return {
    canUndo: can.undo,
    canRedo: can.redo,
    push: useCallback((step) => timeline.push(step), [timeline]),
    drop: useCallback((test) => timeline.drop(test), [timeline]),
    run,
    offer,
  };
}
