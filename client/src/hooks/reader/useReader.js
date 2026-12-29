import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { startLibraryTour } from '../../components/libraryTour';
import { ordOfKey } from '../../utils/verseIndex';
import { useAuth } from '../useAuth';
import { useBookmarks } from '../useBookmarks';
import { useFmtNum } from '../useFmtNum';
import { useGuidedTour } from '../useGuidedTour';
import { useMediaQuery } from '../useMediaQuery';
import { useRecentPageTracker } from '../useRecentPageTracker';
import { useStored } from '../useStored';
import { useToast } from '../useToast';
import { useAnnotations } from './useAnnotations';
import { useDrawing } from './useDrawing';
import { useEditHistory } from './useEditHistory';
import { useFollowRecitation } from './useFollowRecitation';
import { useKeepInSight } from './useKeepInSight';
import { useMarkChanges } from './useMarkChanges';
import { useMarkedPages } from './useMarkedPages';
import { useMarkMemorized } from './useMarkMemorized';
import { useMemorizedPages } from './useMemorizedPages';
import { useMethodTicks } from './useMethodTicks';
import { useNote } from './useNote';
import { usePageContent } from './usePageContent';
import { usePicked } from './usePicked';
import { usePicking } from './usePicking';
import { useReaderKeys } from './useReaderKeys';
import { useReaderLayout } from './useReaderLayout';
import { useReaderPages } from './useReaderPages';
import { useRecitation } from './useRecitation';
import { useSelection } from './useSelection';
import { useSelfTest } from './useSelfTest';
import { useSpanDrag } from './useSpanDrag';
import { useSpanMarks } from './useSpanMarks';
import { useStage } from './useStage';
import { useSwipe } from './useSwipe';
import { useTafsirPanel } from './useTafsirPanel';
import { useTextLabels } from './useTextLabels';
import { useTimerEnd } from './useTimerEnd';
import { useVerseMarks } from './useVerseMarks';
import { useVerseMenu } from './useVerseMenu';
import { useVerseNames } from './useVerseNames';
import { useVerseSearch } from './useVerseSearch';

// The page being read: where the reader is, what is picked, and the recitation. The order matters
// here: what a page turn does to the pick and to the recitation has to be settled before the pages
// read are counted (useRecentPageTracker).
function useReading({ isWide }) {
  const nav = useReaderPages({ isWide });
  const content = usePageContent({ visiblePages: nav.visiblePages, ready: nav.landed });
  const selection = useSelection();
  const recitation = useRecitation({
    verses: content.verses, selectedVerseKey: selection.verseKey, pickedSpan: selection.span,
  });
  const follow = useFollowRecitation({ nav, content, recitation, selection });
  // To be called when the reader does something on the page themselves: that counts as reading it.
  const noteRead = useRecentPageTracker({
    pages: nav.visiblePages,
    page: nav.currentPage,
    active: nav.landed,
    isPlaying: recitation.isPlaying,
    isFollowingAudio: () => recitation.isPlaying && !recitation.readerLedRef.current,
    turnByAudioRef: follow.turnByAudioRef,
  });
  return { nav, content, selection, recitation, follow, noteRead };
}

// What belongs to the account: memorized pages, bookmarks, and the marks with their undo history.
// Hidden, and never even ASKED for, while signed out: anyone can read, and a single 401 would send
// a visitor to the login page.
function useAccountData({ signedIn, authLoading, nav, noteRead }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const fmtNum = useFmtNum();
  const { visiblePages, activePage, landed, landOn } = nav;
  const memorized = useMemorizedPages({ signedIn, authLoading, landOn, onUse: noteRead });
  const bookmarks = useBookmarks({ signedIn, targetPage: activePage, noteRead, showToast, t, fmtNum });
  const annotations = useAnnotations({ signedIn, ready: landed, visiblePages });
  const history = useEditHistory();
  const { change, saving } = useMarkChanges({ annotations, history, noteRead });
  const marks = useVerseMarks({ annotations, change });
  const labels = useTextLabels({ annotations, noteRead });
  return { memorized, bookmarks, annotations, history, marks: { ...marks, change, saving }, labels };
}

// Everything the reader is made of, put together. Each piece is a hook of its own beside this file;
// here is only how they reach each other.
export function useReader() {
  const { user, loading: authLoading } = useAuth();
  const signedIn = !!user;
  const names = useVerseNames();
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');

  const layout = useReaderLayout();
  const { isWide } = layout;
  const { nav, content, selection, recitation, follow, noteRead } = useReading({ isWide });
  const { visiblePages, currentPage, activePage, goToPage } = nav;
  const { verses } = content;
  const { memorized, bookmarks, annotations, history, marks, labels } = useAccountData({ signedIn, authLoading, nav, noteRead });
  // Off for a clean page: the marks go, and what can be pressed on them.
  const [marksVisible, setMarksVisible] = useStored('mushafAnnoVisible', (text) => text !== '0', (on) => (on ? '1' : '0'));
  const markedPages = useMarkedPages({
    summary: annotations.summary, visiblePages, goToPage, onJump: () => setMarksVisible(true),
  });

  // What owns the taps and drags on the page, when something other than picking a verse does.
  const marking = useMarkMemorized({ currentPage, onSaved: memorized.refresh });
  const selfTest = useSelfTest({
    pageOrders: content.pageOrders,
    currentPage,
    onUse: noteRead,
    onHideVerse: (verseKey) => selection.setVerseKey((key) => (key === verseKey ? null : key)),
  });
  const drawing = useDrawing({
    signedIn, isWide, visiblePages, activePage, isMarking: marking.on, annotations, history, noteRead,
    onStart: () => { selection.setVerseKey(null); setMarksVisible(true); },
  });
  const tour = useGuidedTour({
    ready: content.pages.length > 0, // two of its stops are on the page
    seenKey: 'seenLibraryTour',
    start: (options) => startLibraryTour({ ...options, compact: !isWide }),
    onBefore: () => { if (isWide) layout.setSidebar(true); }, // and its first is in the panel
  });

  // Picking a verse or a run of them, and what can be done with it.
  const stage = useStage({ visiblePages, isBlocked: tour.owns });
  // Repeat is pointed at the run too, so that what is marked on the page and what will play can never
  // drift apart.
  const pickSpan = (startOrd, endOrd, extra) => {
    noteRead();
    recitation.setRepeat({ mode: 'range', start: startOrd, end: endOrd });
    selection.setSpan({ startOrd, endOrd, ...extra });
  };
  const drag = useSpanDrag({
    enabled: () => !drawing.isOn && !marking.on && selfTest.style !== 'hide' && !tour.owns(),
    stage,
    verses,
    turn: (dir) => follow.keepingPick(dir === 'next' ? nav.goNext : nav.goPrev),
    onStart: () => selection.setVerseKey(null),
    onPick: (startOrd, endOrd) => {
      pickSpan(startOrd, endOrd, { actions: true });
      selection.setMenuOpen(false);
    },
    onHold: (verseKey) => picking.showActions(verseKey),
  });
  const swipe = useSwipe({
    scrollerRef: stage.scrollerRef,
    isBlocked: () => tour.owns() || drawing.isOn,
    isDrag: drag.isDrag,
    onNext: nav.goNext,
    onPrev: nav.goPrev,
  });
  const picked = usePicked({ selection, dragged: drag.span, verses, isWide });
  const menu = useVerseMenu({ shown: picked.menuShown, hasActions: picked.hasActions });
  const picking = usePicking({
    selection, menu, menuShown: picked.menuShown, marking, selfTest, isDrawing: drawing.isOn, isWide, noteRead,
  });
  const spanMarks = useSpanMarks({
    span: picked.span, signedIn, verses, annotations, change: marks.change, counted: names.verses,
  });

  // The two side panels, and the search.
  const note = useNote({
    currentPage, marks, change: marks.change, onOpen: () => layout.setTafsirOpen(false),
  });
  const tafsir = useTafsirPanel({ layout, selection, verses, activePage, closeOthers: note.close });
  const search = useVerseSearch({
    findBarRef: stage.findBarRef,
    goToPage,
    pickVerse: (verseKey) => {
      selection.setSpan(null);
      selection.setMenuOpen(false);
      follow.pickAcross(verseKey);
    },
  });
  const stepVerse = (dir) => {
    noteRead();
    follow.step(dir, ordOfKey(selection.verseKey) ?? tafsir.ord);
  };

  useTimerEnd({ onOver: () => layout.setTimerOpen(true), recitation });
  useReaderKeys({ tour, signedIn, layout, nav, stage, search, history, drawing, picking, selection, tafsir, note });
  useKeepInSight({
    stage,
    recitedKey: recitation.recitedKey,
    pickedKey: selection.verseKey,
    hit: search.currentHit,
    drawn: content.pages,
    isWide,
    reduceMotion,
  });

  // After the panel crashed (M-14). Drawing the same lists again would only crash again, so they are
  // emptied at once, as they are while they first load, and read afresh.
  const reloadPanel = () => {
    bookmarks.reloadBookmarks({ clear: true });
    annotations.reloadLists();
    memorized.refresh();
  };
  const methodTicks = useMethodTicks();
  const [guideOpen, setGuideOpen] = useState(false); // the seven steps, in full

  return {
    signedIn, names, reduceMotion, layout, nav, content, selection, recitation,
    memorized, bookmarks, annotations, history, marks, labels, marksVisible, setMarksVisible, markedPages,
    marking, selfTest, drawing, tour, stage, drag, swipe, picked, picking, menu, pickSpan, spanMarks,
    note, tafsir, search, stepVerse, methodTicks, guideOpen, setGuideOpen, reloadPanel,
  };
}
