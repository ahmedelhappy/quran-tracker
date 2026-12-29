import { useCallback, useState } from 'react';

// What is picked on the page: a verse, or a run of verses, a "span" ({ startOrd, endOrd }).
//
// What can be done with the pick sits in the bar at the bottom, off the page. A right-click (or
// Enter on the verse) also brings it up beside the verse, as a menu; the pick stays when the menu
// goes. A span shows its actions once it was dragged out or right-clicked (`actions: true`); the
// one the repeat settings point at has none.
//
// Clearing a span only clears what is drawn: the passage that repeat is set to play stays.
export function useSelection() {
  const [verseKey, setVerseKey] = useState(null);
  const [span, setSpan] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const clear = useCallback(() => { setVerseKey(null); setSpan(null); }, []);
  return { verseKey, setVerseKey, span, setSpan, menuOpen, setMenuOpen, clear };
}
