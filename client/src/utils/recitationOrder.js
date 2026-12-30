import { TOTAL_AYAHS } from '../data/quran';

// What the recitation does when a verse ends. Verses are global ayah numbers (1 to 6236), so
// page breaks never enter into it.
//
// `repeat` is what the reader asked for:
//   mode 'off'    straight on through the Quran
//   mode 'verse'  each verse `verse` times, then the next
//   mode 'range'  from `start` to `end`, the whole passage `whole` times. The two counts nest,
//                 inner first: each verse is said `each` times before the passage moves on.
//                 That is how memorizing goes: drill a verse, join it to its neighbours, then
//                 run the passage again.
// `at` is where it stands: the verse, how often it had been said before this time, and the
// passes finished. The answer is where it goes on, in the same shape; the same `ord` means
// "say it again" and null means the recitation is over. A count can be Infinity.
export const afterVerse = (repeat, { ord, said, passes }) => {
  const times = said + 1;
  const goOn = { ord: ord < TOTAL_AYAHS ? ord + 1 : null, said: 0, passes };

  if (repeat.mode === 'verse') return times < repeat.verse ? { ord, said: times, passes } : goOn;
  if (repeat.mode !== 'range') return goOn;

  if (times < repeat.each) return { ord, said: times, passes };
  if (ord < repeat.end) return { ord: ord + 1, said: 0, passes };
  const finished = passes + 1;
  return finished < repeat.whole
    ? { ord: repeat.start, said: 0, passes: finished }
    : { ord: null, said: 0, passes: 0 };
};

// The verse to get ready while `ord` plays: the next DIFFERENT one, whatever repeats of this one
// are still to come. After the end of a passage that is its beginning.
export const verseToPrepare = ({ mode, start, end }, ord) => {
  if (ord == null) return null;
  if (mode === 'range') return ord < end ? ord + 1 : start;
  return ord < TOTAL_AYAHS ? ord + 1 : null;
};
