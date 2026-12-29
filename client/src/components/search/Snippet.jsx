const CONTEXT = 6; // words kept either side of the hits in a long verse
const SHOWN_WHOLE = 18; // verses up to this many words are shown whole

// The part of a long verse around its hits, as [first word, one past the last).
const windowOn = (places, count) => {
  if (count <= SHOWN_WHOLE) return [0, count];
  return [Math.max(0, places[0].from - 1 - CONTEXT), Math.min(count, places.at(-1).to + CONTEXT)];
};

// Neighbouring words alike in being a hit or not, as one run each, so that a phrase is ONE mark,
// spaces included, and reads as one.
const runsOf = (words, places, [start, end]) => {
  const isHit = (i) => places.some(({ from, to }) => i + 1 >= from && i + 1 <= to);
  const runs = [];
  for (let i = start; i < end; i++) {
    const run = runs.at(-1);
    if (run?.isHit === isHit(i)) run.words.push(words[i]);
    else runs.push({ at: i, isHit: isHit(i), words: [words[i]] });
  }
  return runs;
};

// A verse's words with the hits marked, cut to a window around them when it is long.
export default function Snippet({ words, places }) {
  const [start, end] = windowOn(places, words.length);
  return (
    <p className="search-snippet" dir="rtl" lang="ar">
      {start > 0 && '… '}
      {runsOf(words, places, [start, end]).flatMap((run, i) => [
        i > 0 && ' ',
        run.isHit ? <mark key={run.at}>{run.words.join(' ')}</mark> : run.words.join(' '),
      ])}
      {end < words.length && ' …'}
    </p>
  );
}
