import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { startLibraryTour } from '../../components/libraryTour';
import { storage } from '../../utils/safeStorage';

const SETTLE_MS = 350; // for the layout to come to rest

// The reader's tour: on the first visit, or whenever ?tour=1 asks for it (Settings, Replay). It
// waits for the first page, because two of its stops are on it.
//   showPanel()   its first stop is in the side panel
export function useLibraryTour({ pageDrawn, isWide, showPanel }) {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const tourRef = useRef(null);
  const checkedRef = useRef(false);
  const [isRunning, setIsRunning] = useState(false);

  const start = () => {
    const seen = () => storage.set('seenLibraryTour', '1');
    tourRef.current = startLibraryTour({
      t,
      compact: !isWide,
      onDone: () => {
        seen();
        tourRef.current = null;
        setIsRunning(false);
      },
    });
    if (tourRef.current) setIsRunning(true);
    else seen();
  };
  // From the address as it is NOW: the reader adds ?page= by itself, and an older copy dropped it,
  // so the reader fell back to page 1 and saved that as the last page read (L-17).
  const forgetRequest = () => {
    const params = new URLSearchParams(window.location.search);
    params.delete('tour');
    setSearchParams(params, { replace: true });
  };

  const isAsked = searchParams.get('tour') === '1';
  const prepare = useEffectEvent(() => {
    if (!isAsked && storage.get('seenLibraryTour')) return false;
    if (isWide) showPanel();
    return true;
  });
  const begin = useEffectEvent(() => {
    if (isAsked) forgetRequest();
    start();
  });
  useEffect(() => {
    if (checkedRef.current || !pageDrawn) return;
    if (!prepare()) { checkedRef.current = true; return; }
    const id = setTimeout(() => {
      checkedRef.current = true;
      begin();
    }, SETTLE_MS);
    return () => clearTimeout(id);
  }, [pageDrawn]);

  // Leaving the reader in the middle of it.
  useEffect(() => () => {
    tourRef.current?.destroy?.();
    tourRef.current = null;
  }, []);

  return { isRunning, owns: useCallback(() => tourRef.current != null, []) };
}
