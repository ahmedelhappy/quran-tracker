import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';

const FLIP_MS = 220; // the length of the slide in index.css

// The turn of a page. When `flipKey` changes, what was there slides and fades out the way the turn
// goes, while the new content comes in from the other side. The frame around it never moves: only
// this box's content does, and it clips its own overflow. With `animate` off it just swaps.
export default function Flip({ flipKey, dir, animate, children }) {
  const [turn, setTurn] = useState(null); // { dir, leaving }
  const shownRef = useRef({ flipKey, children });

  const startTurn = useEffectEvent((leaving) => setTurn(animate ? { dir, leaving } : null));
  // Before the paint, so that what leaves and what comes appear in the same frame.
  useLayoutEffect(() => {
    const shown = shownRef.current;
    shownRef.current = { flipKey, children };
    if (shown.flipKey !== flipKey) startTurn(shown.children);
  });
  useEffect(() => {
    if (!turn) return;
    const id = setTimeout(() => setTurn(null), FLIP_MS);
    return () => clearTimeout(id);
  }, [turn]);

  return (
    <div className="mushaf-flip">
      {turn && (
        <div className={`mushaf-flip-layer mushaf-flip-exit mushaf-exit-${turn.dir}`} aria-hidden="true">{turn.leaving}</div>
      )}
      <div className={`mushaf-flip-layer ${turn ? `mushaf-enter-${turn.dir}` : ''}`}>{children}</div>
    </div>
  );
}
