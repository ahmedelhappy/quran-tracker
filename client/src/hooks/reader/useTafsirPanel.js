import { useState } from 'react';
import { readSavedTafsirWidth } from '../../components/tafsirWidth';
import { fetchMushafPage, peekMushafPage } from '../../services/mushaf/pages';
import { TAFSIR_EDITIONS } from '../../services/quranApi';
import { verseButton } from '../../utils/mushafDom';
import { reportLoadFailure } from '../../utils/reportError';
import { storage } from '../../utils/safeStorage';
import { keyOfOrd, ordOfKey, pageOfOrd, verseOfOrd } from '../../utils/verseIndex';
import { useDialog } from '../useDialog';
import { useStored } from '../useStored';

const knownEdition = (id) => (TAFSIR_EDITIONS.some((e) => e.id === id) ? id : TAFSIR_EDITIONS[0].id);

// The tafsir panel. It FOLLOWS the picked verse without sharing its life: picking another verse
// moves it there, and letting go of the verse, or starting to draw, leaves it on the one it had.
// Nobody who does that has asked to stop reading. One way only, so there is nothing to sync.
//
//   closeOthers()   the note sheet gives way: the two side panels never stack
export function useTafsirPanel({ layout, selection, verses, activePage, closeOthers }) {
  const { tafsirOpen: isOpen, setTafsirOpen: setIsOpen } = layout;
  const [edition, setEdition] = useStored('tafsirEdition', knownEdition);
  const [width, setWidth] = useState(readSavedTafsirWidth);
  const picked = selection.verseKey;

  // The verse it is on, for when nothing is picked. Closing it is the one thing that forgets it.
  const [keptKey, setKeptKey] = useState(null);
  const verseKey = isOpen ? picked ?? keptKey : null;
  if (keptKey !== verseKey) setKeptKey(verseKey);

  // The verse itself is normally on the page. When its page was turned away (under a drag, say) the
  // last one known by this key stands in, so the panel keeps its text and its name.
  const [known, setKnown] = useState(null);
  const onScreen = verses.find((v) => v.verseKey === verseKey) ?? null;
  if (onScreen && known !== onScreen) setKnown(onScreen);

  const close = () => setIsOpen(false);
  const openOn = (key) => {
    closeOthers();
    setKeptKey(key);
    setIsOpen(true);
  };

  // A span opens it on its first verse WITHOUT picking that, so the span stays. The verse may be on
  // a page that was turned away: its text comes from there, by its address meanwhile.
  const openOnSpan = () => {
    const ord = selection.span.startOrd;
    const key = keyOfOrd(ord);
    const page = pageOfOrd(ord);
    const verseIn = (data) => {
      const verse = data?.verses?.find((v) => v.verseKey === key);
      return verse && { ...verse, page };
    };
    if (!verses.some((v) => v.verseKey === key)) {
      const inMemory = verseIn(peekMushafPage(page));
      setKnown(inMemory ?? { verseKey: key, id: ord, ...verseOfOrd(ord), page });
      if (!inMemory) {
        fetchMushafPage(page).then(
          (data) => setKnown((prev) => (prev?.verseKey === key ? verseIn(data) ?? prev : prev)),
          (error) => reportLoadFailure(error, 'the span verse text'),
        );
      }
    }
    openOn(key);
  };

  return {
    isOpen, edition, setEdition, width, verseKey, close,
    verse: onScreen ?? (known?.verseKey === verseKey ? known : null),
    setWidth: (px) => {
      setWidth(px);
      storage.set('tafsirPanelWidth', String(px));
    },
    // Where its own arrows step from.
    ord: ordOfKey(verseKey),
    openOnVerse: (key) => {
      selection.setVerseKey(key);
      openOn(key);
    },
    openOnSpan,
    // With nothing picked it opens on the first verse of the page, picked for the reader rather
    // than by them, so without its menu. With no page yet it opens on its "tap any verse".
    toggle: () => {
      if (isOpen) { close(); return; }
      const isPickedOnScreen = verses.some((v) => v.verseKey === picked);
      const first = verses.find((v) => v.page === activePage) ?? verses[0];
      if (!isPickedOnScreen) {
        if (first) {
          selection.setMenuOpen(false);
          selection.setVerseKey(first.verseKey);
        }
        selection.setSpan(null);
      }
      openOn(isPickedOnScreen ? picked : first?.verseKey ?? null);
    },
    dialog: useDialog({
      open: isOpen,
      onClose: close,
      modal: layout.isPhone,
      fallbackFocus: () => verseButton(picked),
    }),
  };
}
