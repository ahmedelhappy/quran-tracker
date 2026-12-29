import { ayahWarmMethod, getAyahAudioUrl } from './quranApi';
import { fetchWithTimeout } from '../utils/fetchWithTimeout';

// Warming the audio CDN's edge ahead of the recitation.
//
// Loading the next verse into the idle element is too little runway by itself: it starts when
// the current verse starts, and the short verses of Juz Amma last two seconds, so a cold 502
// (see versePlayer.js) has barely time to be retried before the verse is wanted. So the edge is
// asked for the files a few verses out, with a plain request: no media element, no playback
// state, nothing a failure could break.
//
// Three things about this CDN decided the shape, each measured:
//  - The requests are BLIND. They have to be no-cors, because the CDN sends no
//    access-control-allow-origin, and nothing in the page can then tell a 502 from a 200. So
//    there is no condition to loop on, only a fixed number of touches.
//  - One touch is usually NOT enough: a cold file turned 200 between its 2nd and 8th request.
//  - For the CDN it is a HEAD (ayahWarmMethod). A whole-file GET turned out to be harmful: the
//    CDN answers a fetch gzip-encoded, and the <audio> element later played that cached copy
//    CUT SHORT, by up to a quarter of the verse. A HEAD warms the edge just as well and leaves
//    nothing behind.
export const WARM_AHEAD = 3; // verses
const TOUCHES = 6;
const GAP_MS = 500;
const REMEMBERED = 800; // a long sitting must not grow the set for ever

// One request, and nothing else. Bounded to the headers' arrival, so one the edge never answers
// is let go instead of holding a connection for minutes.
export const touchVerse = (reciter, ord) => {
  fetchWithTimeout(getAyahAudioUrl(reciter, ord), { mode: 'no-cors', method: ayahWarmMethod(reciter) })
    .catch(() => { /* a failed warm-up is a no-op by design */ });
};

export const createEdgeWarmer = () => {
  const warmed = new Set();
  let generation = 0;

  return {
    warm(reciter, ord) {
      const key = `${reciter}:${ord}`;
      if (warmed.has(key)) return;
      if (warmed.size > REMEMBERED) warmed.clear();
      warmed.add(key);

      const born = generation;
      const touch = (n) => {
        if (born !== generation) return;
        touchVerse(reciter, ord);
        // Widening gaps: the early ones ask the origin for the file, the later ones confirm
        // that it arrived.
        if (n + 1 < TOUCHES) setTimeout(() => touch(n + 1), GAP_MS * (n + 1));
      };
      touch(0);
    },
    // Playback stopped, or the reciter changed: the requests still to come are dropped.
    retire() { generation += 1; },
  };
};
