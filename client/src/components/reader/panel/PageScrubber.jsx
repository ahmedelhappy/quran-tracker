import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { JUZ_RANGES, juzOfPage } from '../../../data/juzRanges';
import { TOTAL_PAGES } from '../../../data/quran';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import { useFmtNum } from '../../../hooks/useFmtNum';
import { holdPrefetch, resumePrefetch } from '../../../services/mushaf/pagePrefetch';
import { joinParts } from '../../../utils/formatNumber';
import { useGo } from './useGo';

// The mushaf is a right-to-left book whatever the interface's language, so the track always has page 1 at its
// right end and 604 at its left. Rather than fight the browsers' ways with a right-to-left slider, it keeps its
// ordinary left-to-right run and the VALUE is turned around: v stands for page 605 - v. So the picture and the
// hit-testing agree without a transform.
const turned = (n) => TOTAL_PAGES + 1 - n;
// How far from the left a page is on the track, for what is drawn along it.
const percentOf = (page) => ((TOTAL_PAGES - page) / (TOTAL_PAGES - 1)) * 100;
// Every fifth Juz: enough to aim by, without turning the line into a ruler.
const TICKS = JUZ_RANGES.filter(({ juz }) => juz > 1 && juz % 5 === 1);

// A slim slider to get around the whole mushaf without typing. While the thumb is dragged only the bubble over
// it moves; the mushaf goes there once, when it is let go, and what would be loaded around the pages on the way
// is held back until then.
export default function PageScrubber() {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const { nav } = useReaderContext();
  const go = useGo();
  const [dragged, setDragged] = useState(null); // the page under the thumb while it is dragged
  const page = dragged ?? nav.currentPage;
  const label = joinParts([fmtNum(page), t('library.juzInfoLabel', { n: juzOfPage(page) })], i18n.language === 'ar');

  const move = (e) => {
    const to = turned(Number(e.target.value));
    if (dragged !== null) setDragged(to);
    // A step from the keyboard, or a screen reader's own gesture, goes there at once. The phone's sheet stays: it
    // must not close on the first arrow key.
    else nav.goToPage(to);
  };
  const letGo = () => {
    if (dragged === null) return;
    resumePrefetch();
    go(dragged);
    setDragged(null);
  };
  return (
    <div className="page-scrubber">
      {dragged !== null && <div className="page-scrubber-bubble" style={{ left: `${percentOf(page)}%` }}>{label}</div>}
      <div className="page-scrubber-track">
        {TICKS.map(({ juz, start }) => (
          <span key={juz} className="page-scrubber-tick" style={{ left: `${percentOf(start)}%` }} aria-hidden="true" />
        ))}
        <input
          type="range"
          className="page-scrubber-input"
          dir="ltr" // a browser turns a slider around inside a right-to-left page, which would undo the turned value
          min={1}
          max={TOTAL_PAGES}
          step={1}
          value={turned(page)}
          onChange={move}
          onPointerDown={() => { holdPrefetch(); setDragged(nav.currentPage); }}
          onPointerUp={letGo}
          onPointerCancel={letGo}
          aria-label={t('library.scrubberLabel')}
          aria-valuetext={label}
        />
      </div>
    </div>
  );
}
