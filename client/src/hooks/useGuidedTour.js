import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { storage } from '../utils/safeStorage';

const SETTLE_MS = 350; // for the layout to come to rest before anything is spotlighted

// A page's guided tour: once, on the first visit, and whenever ?tour=1 asks for it (Settings,
// Replay).
//
//   ready      what the tour points at is on screen
//   seenKey    where "it was seen" is remembered
//   start({ t, onDone })   starts it, and answers driver.js's instance (services/tour/startTour.js)
//   onBefore() puts on screen what a stop needs
// Answers whether it is running, and `owns()`, the same for code that runs outside of drawing.
export function useGuidedTour({ ready, seenKey, start, onBefore }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tourRef = useRef(null);
  const isSettledRef = useRef(false); // it was shown, or it was seen before
  const [isRunning, setIsRunning] = useState(false);

  const isAsked = searchParams.get('tour') === '1';
  const isDue = useEffectEvent(() => isAsked || !storage.get(seenKey));
  const prepare = useEffectEvent(() => onBefore?.());
  const begin = useEffectEvent(() => {
    if (isAsked) {
      // From the address as it is NOW: the reader adds ?page= by itself, and an older copy dropped
      // it, so the reader fell back to page 1 and saved that as the last page read (L-17).
      const params = new URLSearchParams(window.location.search);
      params.delete('tour');
      setSearchParams(params, { replace: true });
    }
    let isOver = false;
    const tour = start({
      t,
      onDone: () => {
        isOver = true;
        storage.set(seenKey, '1');
        tourRef.current = null;
        setIsRunning(false);
      },
    });
    if (!tour || isOver) return; // nothing to point at
    tourRef.current = tour;
    setIsRunning(true);
  });
  useEffect(() => {
    if (!ready || isSettledRef.current) return;
    if (!isDue()) { isSettledRef.current = true; return; }
    prepare();
    const id = setTimeout(() => { isSettledRef.current = true; begin(); }, SETTLE_MS);
    return () => clearTimeout(id);
  }, [ready]);

  // Leaving the page in the middle of it: it must not stay over the next one.
  useEffect(() => () => {
    tourRef.current?.destroy?.();
    tourRef.current = null;
  }, []);

  return { isRunning, owns: useCallback(() => tourRef.current != null, []) };
}
