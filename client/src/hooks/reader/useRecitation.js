import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { resolveReciterId } from '../../data/reciters';
import { createWarmer, WARM_AHEAD } from '../../services/recitation/cdnWarmUp';
import { watchHandover } from '../../services/recitation/handover';
import { measureVerse } from '../../services/recitation/verseEdges';
import { VersePlayer } from '../../services/recitation/versePlayer';
import { afterVerse, verseToPrepare } from '../../utils/recitationOrder';
import { keyOfOrd, ordOfKey } from '../../utils/verseIndex';
import { SPEEDS } from '../../components/reader/options';
import { TOTAL_AYAHS } from '../../data/quran';
import { useLatest } from '../useLatest';
import { useStored } from '../useStored';
import { useRepeat } from './useRepeat';

const STALL_CHECK_MS = 1000;
const isVerse = (ord) => ord >= 1 && ord <= TOTAL_AYAHS;

const knownRate = (text) => (SPEEDS.includes(parseFloat(text)) ? parseFloat(text) : 1);

// The recitation: which verse, playing or not, at what speed, repeated how.
//
// A verse is a global ayah number (1 to 6236), not a place on the page: a passage can end two
// pages later, and plain listening runs past the page break. The page follows the recitation
// (useFollowRecitation), never the other way round. The <audio> pair itself is `player`
// (services/recitation/versePlayer.js), drawn by RecitationAudio.
//
//   verses             those on screen
//   selectedVerseKey   the picked verse, and
//   pickedSpan         the picked span: what the play button starts from
export function useRecitation({ verses, selectedVerseKey, pickedSpan }) {
  const [playingOrd, setPlayingOrd] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [failed, setFailed] = useState(false);
  // A saved id from an older build always resolves; one this build doesn't know quietly becomes
  // the default.
  const [reciter, setReciter] = useStored('reciter', resolveReciterId);
  const [rate, setRate] = useStored('playbackRate', knownRate);
  // The pause between verses: 'natural' as recorded, 'tight' trimmed (services/recitation/handover.js).
  const [pauseStyle, setPauseStyle] = useStored('versePause', (text) => (text === 'tight' ? 'tight' : 'natural'));
  const { repeat, setRepeat } = useRepeat({ verses, selectedVerseKey });

  const [player] = useState(() => new VersePlayer({
    buffering: setBuffering, failed: setFailed, stopped: () => setIsPlaying(false),
  }));
  const [warmer] = useState(createWarmer);
  useLayoutEffect(() => { player.sync({ ord: playingOrd, playing: isPlaying, reciter, rate }); });

  // Set when the READER turns the page while the recitation plays. It keeps sounding, but it
  // stops steering the page, until playback is aimed on purpose again (useFollowRecitation).
  const readerLedRef = useRef(false);

  useEffect(() => { player.applyRates(); }, [player, rate]); // the idle element too: it holds the next verse

  // Another reciter: the same verses, different files. Before the effect that shows the verse,
  // so that one loads it again.
  useEffect(() => {
    warmer.retire();
    player.dropFiles();
  }, [player, warmer, reciter]);
  // Speed and pausing are applied by their own calls: running this for them would start the
  // verse again.
  useEffect(() => { if (playingOrd != null) player.show(playingOrd); }, [player, playingOrd, reciter]);

  // Get the next verse ready while this one plays: its file in the idle element, the silence at
  // the edges of both files for the hand-over, and the CDN's edge a few verses further.
  const prepared = isPlaying ? verseToPrepare(repeat, playingOrd) : null;
  useEffect(() => {
    if (playingOrd == null || !isPlaying) return;
    measureVerse(reciter, playingOrd);
    if (prepared == null || prepared === playingOrd) return;
    measureVerse(reciter, prepared);
    player.prepare(prepared);
  }, [player, playingOrd, isPlaying, prepared, reciter]);
  useEffect(() => {
    if (playingOrd == null || !isPlaying) return;
    let ord = playingOrd;
    for (let ahead = 0; ahead < WARM_AHEAD; ahead++) {
      ord = verseToPrepare(repeat, ord);
      if (ord == null || ord === playingOrd) break;
      warmer.warm(reciter, ord);
    }
  }, [warmer, playingOrd, isPlaying, repeat, reciter]);

  useEffect(() => {
    if (playingOrd == null || !isPlaying) return;
    const id = setInterval(() => player.checkForStall(), STALL_CHECK_MS);
    return () => clearInterval(id);
  }, [player, playingOrd, isPlaying]);

  const stop = useCallback(() => {
    warmer.retire();
    player.stop();
    setPlayingOrd(null);
    setIsPlaying(false);
    setBuffering(false);
    setRepeat({ said: 0, passes: 0 });
    readerLedRef.current = false;
  }, [player, warmer, setRepeat]);

  const goTo = (ord) => { setPlayingOrd(ord); setIsPlaying(true); };
  const resume = () => { player.resume(); setIsPlaying(true); };
  const pause = () => { player.pause(); setIsPlaying(false); };

  // Play from this verse, and take the page along again.
  const play = (ord) => {
    if (!isVerse(ord)) return;
    setFailed(false);
    if (ord === playingOrd) { if (!isPlaying) resume(); return; }
    setRepeat({ said: 0 });
    readerLedRef.current = false;
    goTo(ord);
  };
  // Load a verse without starting it: paused stays paused.
  const cue = (ord) => {
    if (!isVerse(ord) || ord === playingOrd) return;
    setFailed(false);
    setRepeat({ said: 0 });
    setPlayingOrd(ord);
  };

  // The verse before or after, through the whole Quran; with nothing loaded, the first or the
  // last on screen.
  const step = (dir) => {
    readerLedRef.current = false; // "next verse" means show me it, too
    if (playingOrd == null) { play(ordOfKey((dir > 0 ? verses[0] : verses.at(-1))?.verseKey)); return; }
    setRepeat({ said: 0 });
    if (isVerse(playingOrd + dir)) goTo(playingOrd + dir);
    else stop();
  };

  // The play button always does what its icon says. As PAUSE it pauses. As PLAY it starts what
  // the reader has PICKED, a verse or the start of a span, which need not be the verse still
  // loaded from last time; with nothing picked it goes on, or starts at the top of the page.
  const togglePlay = () => {
    if (isPlaying) { pause(); return; }
    const picked = pickedSpan?.startOrd ?? ordOfKey(selectedVerseKey) ?? (repeat.mode === 'range' ? repeat.start : null);
    if (playingOrd == null) play(picked ?? ordOfKey(verses[0]?.verseKey));
    else if (picked != null && picked !== playingOrd) play(picked);
    else resume();
  };

  const toggleVerse = (ord) => {
    if (ord == null) return;
    if (ord === playingOrd && isPlaying) pause();
    else play(ord);
  };

  // A passage, from its beginning, with the counts the settings hold.
  const playPassage = (start, end) => {
    setRepeat({ mode: 'range', start, end });
    setRepeat({ said: 0, passes: 0 });
    play(start);
  };

  const onVerseEnd = () => {
    if (playingOrd == null) return;
    const { ord, said, passes } = afterVerse(repeat, { ord: playingOrd, said: repeat.said, passes: repeat.passes });
    if (ord == null) { stop(); return; }
    setRepeat({ said, passes });
    if (ord === playingOrd) player.replay();
    goTo(ord);
  };

  // The verse that follows the end of this one, for the hand-over: none when it is said again
  // or the recitation is over.
  const nextOrd = () => {
    const next = afterVerse(repeat, { ord: playingOrd, said: repeat.said, passes: repeat.passes }).ord;
    return next === playingOrd ? null : next;
  };
  const latest = useLatest({ nextOrd, onVerseEnd });
  useEffect(() => {
    if (playingOrd == null || !isPlaying) { player.cancelEarly(); return; }
    return watchHandover(player, {
      nextOrd: () => latest.current.nextOrd(),
      onLetGo: () => latest.current.onVerseEnd(),
      tight: pauseStyle === 'tight',
    });
  }, [player, playingOrd, isPlaying, pauseStyle, latest]);

  return {
    player, playingOrd, isPlaying, buffering, failed, readerLedRef,
    // The verse to tint. Only while it really plays: pausing clears it, and going on brings it back.
    recitedKey: isPlaying && playingOrd != null ? keyOfOrd(playingOrd) : null,
    reciter, setReciter: (id) => { setReciter(id); setRepeat({ said: 0, passes: 0 }); },
    rate, setRate, pauseStyle, setPauseStyle, repeat, setRepeat,
    prepared, play, cue, step, pause, resume, stop, togglePlay, toggleVerse, playPassage, onVerseEnd,
  };
}
