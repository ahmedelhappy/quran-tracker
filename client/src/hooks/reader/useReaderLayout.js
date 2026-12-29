import { useCallback, useState } from 'react';
import { storage } from '../../utils/safeStorage';
import { BELOW_LG, BELOW_MD, useMediaQuery } from '../useMediaQuery';
import { useStored } from '../useStored';

// What stands around the page. From lg there is room beside it: the panel and the tafsir dock
// there, and a spread fits. Below lg, what the panel holds comes up as sheets over the page.
export function useReaderLayout() {
  const isWide = !useMediaQuery(BELOW_LG);
  // Below md the tafsir and note sheets come up with a backdrop, as modal dialogs; from md they
  // sit beside the page (M-12).
  const isPhone = useMediaQuery(BELOW_MD);
  const canHover = useMediaQuery('(hover: hover)');

  // What is up over the page: 'goto' (the way around, and the bookmarks), 'tools' or 'audio' (the
  // recitation's settings), or null. From lg only the last, as a small window over the bar.
  const [sheet, setSheet] = useState(null);
  const [tafsirOpen, setTafsirOpen] = useState(false);

  // The timer's row in the panel, folded to one line by default and remembered. It is kept
  // here so the bar's running time can open it along with the panel.
  const [timerOpen, setTimerOpen] = useStored('readerTools', (text) => text === '1', (open) => (open ? '1' : '0'));

  // The panel is shown or hidden by its own button (or S), and that choice is remembered.
  //
  // Docking the tafsir takes the panel's room, so opening it hides the panel, but only as a
  // DEFAULT. Show the panel again and that choice stands: both stay docked, and closing the
  // tafsir changes nothing. Otherwise the panel comes back when the tafsir goes.
  const [sidebarWanted, setSidebarWanted] = useState(() => storage.get('mushafSidebar') !== '0');
  const tafsirDocked = tafsirOpen && isWide;
  const [docked, setDocked] = useState(tafsirDocked);
  const [chosenSince, setChosenSince] = useState(false); // since the tafsir docked
  if (docked !== tafsirDocked) {
    setDocked(tafsirDocked);
    setChosenSince(false);
  }
  const sidebarOpen = sidebarWanted && (!tafsirDocked || chosenSince);
  const setSidebar = useCallback((open) => {
    setSidebarWanted(open);
    setChosenSince(true);
    storage.set('mushafSidebar', open ? '1' : '0');
  }, []);

  return {
    isWide, isPhone, canHover, sheet, setSheet, closeSheet: () => setSheet(null),
    timerOpen, setTimerOpen, tafsirOpen, setTafsirOpen,
    panelShown: isWide && sidebarOpen,
    setSidebar,
    // The panel's button and key; below lg what it holds is in the Tools sheet.
    togglePanel: () => (isWide ? setSidebar(!sidebarOpen) : setSheet('tools')),
  };
}
