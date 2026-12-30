import { coverageOf, shareOfUnit, toggleOrdRange, unitOrdRange } from '../utils/unitRanges';
import { useDragSelect } from './useDragSelect';

// A selection of memorized parts, as the tiles of the picker see it.
//   coverage, setCoverage   the selection, as merged verse ranges, and its state setter
//   original                the editor's: the coverage as it was loaded
//
//   statusOf(kind, n)   'full' | 'partial' | 'none', or 'removed' in the editor: something of the unit
//                       was memorized when it opened, and nothing is now
//   shareOf(kind, n)    0 to 1
//   pressProps(kind, n) for a tile: a press toggles it, and dragging across tiles toggles each one
//
// Units meet mid-page, so everything here goes by verses: a tile whose neighbour merely shares its
// boundary page is neither selected nor removed with it.
export function useUnitSelection({ coverage, setCoverage, original }) {
  const drag = useDragSelect();
  const rangeStatus = (range) => {
    const status = coverageOf(coverage, range);
    return status === 'none' && original && coverageOf(original, range) !== 'none' ? 'removed' : status;
  };
  // Always an updater: a drag across tiles toggles several in one gesture with the handler it started
  // with, and a value computed from that render's selection made each tile overwrite the one before
  // (only the last Juz of a sweep stayed).
  const toggle = (kind) => (n) => setCoverage((current) => toggleOrdRange(current, unitOrdRange(kind, n)));

  return {
    isEditor: original != null,
    statusOf: (kind, n) => rangeStatus(unitOrdRange(kind, n)),
    shareOf: (kind, n) => shareOfUnit(coverage, kind, n),
    fullCount: (kind, numbers) => numbers.filter((n) => coverageOf(coverage, unitOrdRange(kind, n)) === 'full').length,
    pressProps: (kind, n) => ({
      onPointerDown: (e) => drag.start(e, n, toggle(kind)),
      onClick: () => drag.handleClick(n, toggle(kind)),
    }),
  };
}
