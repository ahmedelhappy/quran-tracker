import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useFmtNum } from '../../hooks/useFmtNum';
import { marginMarks } from '../../utils/marginMarks';
import { LINES_PER_PAGE } from '../../utils/printedLines';
import Tooltip from '../Tooltip';

// How far past the text's edge an ornament hangs, in the frame's own 576px space: it clears the
// decorative border and padding (14 + 12 px) plus a visible gap, so it reads as hanging IN the margin
// rather than sitting on the border art. It has to fit the gutter `.mushaf-canvas-frame` keeps around
// the page (index.css, which gives a phone's narrower gutter its own --mark-hang).
const HANG = 'calc(-1 * var(--mark-hang, 80px))';
const STACK_STEP = 26; // px between marks that share a line, scaled with the frame

// The marks in the page's outer margin (utils/marginMarks.js).
//
// Beside the page's own grid, not a child of it: that grid, and the page-turn wrapper around it, both
// clip what overflows, which would cut the ornaments off right as they cross the frame's border. One
// level up, directly in `.mushaf-frame`, they hang past the border like the print.
export default function MushafMarks({ pageData, outerEdge, rubBefore }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  // The ornamental first spread isn't a 15-line grid, so it carries no margin marks.
  const marks = useMemo(() => (pageData.ornamental ? [] : marginMarks(pageData, rubBefore)), [pageData, rubBefore]);
  if (!marks.length) return null;
  return (
    <div className="mushaf-marks" dir="rtl">
      {marks.map(({ key, line, kind, label, name, n, place, count }) => {
        const said = t(`library.marks.${name}`, n && { n: fmtNum(n) });
        const offset = (place - (count - 1) / 2) * STACK_STEP;
        return (
          <div
            key={key}
            className={`mushaf-mark mushaf-mark--${kind}`}
            style={{ top: `${((line - 0.5) / LINES_PER_PAGE) * 100}%`, [outerEdge]: HANG, transform: `translateY(calc(-50% + ${offset}px))` }}
          >
            <Tooltip label={said}>
              <span className="mushaf-mark-btn" role="img" aria-label={said}>
                <span className="mushaf-mark-star">{kind === 'sajda' ? '۩' : '۞'}</span>
                {label && <span className="mushaf-mark-label">{label}</span>}
              </span>
            </Tooltip>
          </div>
        );
      })}
    </div>
  );
}
