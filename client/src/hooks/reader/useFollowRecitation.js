import { useEffect, useRef } from 'react';
import { TOTAL_AYAHS } from '../../data/quran';
import { decodePageFont } from '../../services/mushaf/pageFonts';
import { holdPrefetch, setPrefetchFocus, stopPrefetch } from '../../services/mushaf/pagePrefetch';
import { fetchMushafPage } from '../../services/mushaf/pages';
import { keyOfOrd, ordOfKey, pageOfOrd } from '../../utils/verseIndex';

// Who leads, the reader or the recitation: what a page turn does to the picked verse, and how
// the page and the picked verse follow the verse being recited.
//
// It answers `turnByAudioRef` (whether the last turn was one the recitation made), and the turns
// that keep the pick: `keepingPick`, `pickAcross` and `step`.
export function useFollowRecitation({ nav, content, recitation, selection }) {
  const { currentPage, view, visiblePages, goToPage, pageStep } = nav;
  const { verses, hasArrived, hasFailed } = content;
  const { playingOrd, isPlaying, prepared, readerLedRef } = recitation;
  const { verseKey: pickedKey, setVerseKey: pick } = selection;

  // Set just before a turn that is not the reader's own, so it can be told apart when it comes.
  const turnForAudioRef = useRef(false);
  const turnForSelectionRef = useRef(false);
  const turnByAudioRef = useRef(false);
  const landOnRef = useRef(null); // a verse to pick once its page is on screen

  // The picked verse can ride along with the recitation. `followedRef` is the last verse it
  // followed to, `ridingRef` says the two are still in step.
  const ridingRef = useRef(false);
  const followedRef = useRef(null);

  // The page turned. The picked verse is let go, because it is no longer on screen, unless the
  // turn was made to reach it, or by the recitation it is riding along with. (The tafsir panel is
  // not closed: turning the page is "show me the next page", never "put the tafsir away".)
  //
  // The recitation is not stopped either. Turning the page while listening is an ordinary thing
  // to do. The reader takes the wheel instead: the sound goes on, and the page stops chasing it.
  useEffect(() => {
    const byAudio = turnForAudioRef.current;
    const forSelection = turnForSelectionRef.current;
    turnForAudioRef.current = false;
    turnForSelectionRef.current = false;
    turnByAudioRef.current = byAudio;
    if (!byAudio) readerLedRef.current = true;
    if (!forSelection && !(byAudio && ridingRef.current)) pick(null);
  }, [currentPage, view, readerLedRef, pick]);

  // While the picked verse and the recitation are in step, every new verse carries the pick
  // along, so the actions, the band on the page and the tafsir follow without a touch. Picking
  // another verse breaks the link. With nothing picked nothing is conjured up: pressing play must
  // not make actions appear out of thin air.
  const pickedRef = useRef(null);
  useEffect(() => { pickedRef.current = pickedKey; }, [pickedKey]);
  useEffect(() => {
    const picked = ordOfKey(pickedRef.current);
    ridingRef.current = playingOrd != null && isPlaying && picked != null
      && (picked === playingOrd || picked === followedRef.current);
    if (!ridingRef.current) return;
    // Its page may still be on its way: this runs again, and lands, once the verses are in.
    const key = keyOfOrd(playingOrd);
    if (!verses.some((v) => v.verseKey === key)) return;
    followedRef.current = playingOrd;
    pick(key);
  }, [playingOrd, isPlaying, verses, pick]);

  useEffect(() => {
    const key = landOnRef.current;
    if (!key || !verses.some((v) => v.verseKey === key)) return;
    landOnRef.current = null;
    pick(key);
  }, [verses, pick]);

  // Keep the mushaf on the verse being recited, unless the reader has turned the page themselves
  // since: then the recitation is only sound, until it is aimed on purpose again.
  useEffect(() => {
    if (playingOrd == null || readerLedRef.current) return;
    const page = pageOfOrd(playingOrd);
    if (!page || visiblePages.includes(page)) return;
    turnForAudioRef.current = goToPage(page);
  }, [playingOrd, visiblePages, goToPage, readerLedRef]);

  // The next verse's page, ready while this one still plays, so that turn draws at once.
  useEffect(() => {
    const page = prepared == null ? null : pageOfOrd(prepared);
    if (!page || visiblePages.includes(page)) return;
    fetchMushafPage(page).catch(() => {});
    decodePageFont(page);
  }, [prepared, visiblePages]);

  // The pages around the one being read, ready to draw (services/mushaf/pagePrefetch.js). It waits while
  // a page is still loading, so that one has the connection, and yields to the audio.
  useEffect(() => {
    if (!hasArrived || hasFailed) { holdPrefetch(); return; }
    setPrefetchFocus({ visible: visiblePages, step: pageStep, playing: isPlaying });
  }, [hasArrived, hasFailed, visiblePages, pageStep, isPlaying]);
  useEffect(() => stopPrefetch, []);

  // Runs a turn that is not to let go of the pick. Answers whether it turned at all: when there was
  // nothing to turn to, the mark must not be left for a later turn.
  const keepingPick = (turn, { withAudio = false } = {}) => {
    turnForSelectionRef.current = true;
    if (withAudio) turnForAudioRef.current = true;
    const turned = turn();
    if (!turned) {
      turnForSelectionRef.current = false;
      if (withAudio) turnForAudioRef.current = false;
    }
    return turned;
  };

  // Picks a verse that may be on another page: it is turned to, and the verse is picked once its
  // words are in. With `withAudio` the turn counts as the recitation's.
  //
  // While a page is on its way, or could not be loaded, `verses` are still those of the page before:
  // a verse among them has to be turned back to.
  const pickAcross = (verseKey, options) => {
    if (hasArrived && verses.some((v) => v.verseKey === verseKey)) { pick(verseKey); return; }
    landOnRef.current = verseKey;
    keepingPick(() => goToPage(pageOfOrd(ordOfKey(verseKey))), options);
  };

  // Moves the pick one verse along, through the whole Quran. The recitation comes too: playing it
  // goes on from there, and loaded but paused it stays paused. (Counting "paused" as going made the
  // arrows start a recitation the reader had stopped, L-17.)
  const step = (dir, from) => {
    const start = from ?? ordOfKey(verses[0]?.verseKey);
    const ord = start + dir;
    if (start == null || ord < 1 || ord > TOTAL_AYAHS) return;
    if (isPlaying) recitation.play(ord);
    else if (playingOrd != null) recitation.cue(ord);
    pickAcross(keyOfOrd(ord), { withAudio: isPlaying });
  };

  return { turnByAudioRef, keepingPick, pickAcross, step };
}
