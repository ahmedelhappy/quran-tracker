import { useState, useMemo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiSearch, FiX } from 'react-icons/fi';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import NumberInput from './ui/NumberInput';
import Segmented from './ui/Segmented';
import { inputCls } from './ui/styles';
import { SURAH_PAGES } from '../data/surahPages';
import { HIZB_RANGES, RUB_RANGES } from '../data/hizbRanges';
import { JUZ_RANGES } from '../data/juzRanges';
import {
  hizbOrdRange, rubOrdRange, surahOrdRange, pageOrdRange, mergeOrdRanges, subtractOrdRanges,
  coverageOf, fullyCoveredPages, pagesCovered, percent, shareOf,
} from '../utils/unitRanges';
import { toPageRanges, rangesToPages, validateRanges, countIn } from '../utils/pageRanges';
import { useDragSelect } from '../hooks/useDragSelect';
import { useFmtNum } from '../hooks/useFmtNum';

// The most used first; Hizb and its quarters are for those who count that way.
const MODES = [
  { mode: 'juz',   labelKey: 'onboarding.byJuz' },
  { mode: 'surah', labelKey: 'onboarding.bySurah' },
  { mode: 'range', labelKey: 'onboarding.byRange' },
  { mode: 'hizb',  labelKey: 'onboarding.byHizb' },
  { mode: 'rub',   labelKey: 'onboarding.byQuarterHizb' },
];

const TILE = 'border cursor-pointer transition-colors touch-pan-y select-none forced-color-adjust-none';
const TILE_FULL = 'bg-brand text-white border-brand';
const TILE_REMOVED = 'bg-danger-soft border-danger-line text-danger-ink';
const TILE_PARTIAL = 'bg-review-soft border-review-line text-review-ink';
const TILE_NONE = 'bg-surface border-line-strong text-ink hover:bg-subtle';
const tileClass = ({ isFull, isPartial, isRemoved }) =>
  `${TILE} ${isFull ? TILE_FULL : isRemoved ? TILE_REMOVED : isPartial ? TILE_PARTIAL : TILE_NONE}`;

// Percentage of a unit's VERSES that are covered, for the editor's tile badge.
const verseCoveragePct = (merged, range) => percent(shareOf(merged, range));

// "Which parts have you memorized?" — the five-tab selector (Juz, Hizb, quarter
// Hizb, Surah, page Range) shared by Onboarding and the Settings progress editor.
// It used to be written out twice and the two copies had drifted (M-20).
//
// The selection is VERSE ranges (global ayah numbers, `coverage`), owned by the
// parent: a Juz starts at the top of a page, but a Surah, Hizb or quarter-Hizb
// boundary falls mid-page and adjacent units SHARE that page, so rounding to
// pages spilled a selection into both neighbours. The page-shaped tabs (Juz,
// Range) read and write a derived view of whole pages and carry over the
// sub-page coverage they cannot show — rebuilding from pages alone once dropped
// it (toggling Juz 1 deleted a half-memorized page 22).
//
//   coverage        the selection, as merged verse ranges
//   setCoverage     the parent's state setter (takes a value or an updater)
//   original        the Settings editor's: { pages: Set, coverage } as loaded.
//                   With it the picker also shows what the change removes (red)
//                   and how much of a partly memorized unit is.
//   onRangeErrorsChange(hasErrors)  the Pages tab's rows became (in)valid
//
// The tab, the surah search and the range rows are this component's own state;
// remount it (a new `key`) to start them over.
export default function MemorizedUnitPicker({ coverage, setCoverage, original, onRangeErrorsChange }) {
  const { t, i18n } = useTranslation();
  const fmtNum = useFmtNum();
  const isArabic = i18n.language === 'ar';
  const editor = original != null;
  const [selectionMode, setSelectionMode] = useState('juz');
  const [surahSearch, setSurahSearch] = useState('');
  const [pageRanges, setPageRanges] = useState([{ start: '', end: '' }]);
  const [rangeErrors, setRangeErrorsState] = useState([{}]);
  const ds = useDragSelect(); // drag across tiles to toggle the whole swept range

  const setRangeErrors = (next) => {
    setRangeErrorsState(next);
    onRangeErrorsChange?.(next.some(e => e.start || e.end));
  };
  // The range rows die with the picker (Onboarding's Back, the editor closing),
  // so their errors must not outlive it: a parent that kept "has errors" would
  // block its Continue or Save with nothing on screen to say why.
  const reportRef = useRef(onRangeErrorsChange);
  useEffect(() => { reportRef.current = onRangeErrorsChange; }, [onRangeErrorsChange]);
  useEffect(() => () => reportRef.current?.(false), []);

  const selectedPages = useMemo(() => fullyCoveredPages(coverage), [coverage]);
  const origPages = original?.pages;
  const origCoverage = original?.coverage;

  // Whole pages in, whole pages out — see the note above about sub-page coverage.
  // Always an updater, worked out from the selection as it is when it applies:
  // a drag across tiles toggles several in one gesture with the handler it
  // started with, and a value computed from that render's selection made each
  // tile overwrite the one before (only the last Juz of a sweep stayed).
  const setSelectedPages = (next) => setCoverage((current) => {
    const prevFull = fullyCoveredPages(current);
    const pages = typeof next === 'function' ? next(prevFull) : next;
    const subPage = subtractOrdRanges(current, [...prevFull].map(pageOrdRange));
    return mergeOrdRanges([...subPage, ...[...pages].map(pageOrdRange)]);
  });

  // Toggle every page in [start, end]: clear them if fully covered, otherwise add them all.
  const toggleRange = (start, end) => setSelectedPages(prev => {
    const next = new Set(prev);
    const full = countIn(next, start, end) === (end - start + 1);
    for (let p = start; p <= end; p++) { if (full) next.delete(p); else next.add(p); }
    return next;
  });
  const toggleJuz = (n) => { const r = JUZ_RANGES.find(j => j.juz === n); if (r) toggleRange(r.start, r.end); };
  // Surah, Hizb and quarter-Hizb are verse-exact: they add and remove the unit's
  // own verse span, which is what stops a selection bleeding into the unit next
  // door over the page the two share — and what lets a surah's last verses, on
  // the page the next surah opens, be selected at all (M-13). Same span the
  // server compiles for /progress/units.
  const toggleUnitRange = (range) => {
    if (!range) return;
    setCoverage((c) => (coverageOf(c, range) === 'full'
      ? subtractOrdRanges(c, [range])
      : mergeOrdRanges([...c, range])));
  };
  const toggleHizb = (n) => toggleUnitRange(hizbOrdRange(n));
  const toggleRub = (n) => toggleUnitRange(rubOrdRange(n));
  const toggleSurah = (n) => toggleUnitRange(surahOrdRange(n));

  const filteredSurahs = SURAH_PAGES.filter(s => {
    if (!surahSearch.trim()) return true;
    const q = surahSearch.trim().toLowerCase();
    return (
      s.name.toLowerCase().includes(q) ||
      s.arabic.includes(surahSearch.trim()) ||
      String(s.number).includes(q)
    );
  });

  // Tabs are views over one selection, so switching only re-renders. The Range
  // tab keeps editable text rows, so they are regenerated from it on entering.
  const handleTabSwitch = (newMode) => {
    if (newMode === selectionMode) return;
    if (newMode === 'range') {
      const derived = toPageRanges(Array.from(selectedPages).sort((a, b) => a - b));
      setPageRanges(derived);
      setRangeErrors(derived.map(() => ({})));
    }
    setSurahSearch('');
    setSelectionMode(newMode);
  };

  const addRange = () => {
    setPageRanges(r => [...r, { start: '', end: '' }]);
    setRangeErrors([...rangeErrors, {}]);
  };
  // Taking the last row out leaves an empty one to type in.
  const removeRange = (i) => {
    const rest = pageRanges.filter((_, idx) => idx !== i);
    const updated = rest.length ? rest : [{ start: '', end: '' }];
    setPageRanges(updated);
    // Checked again: a row that overlapped only the one removed is fine now.
    setRangeErrors(validateRanges(updated));
    setSelectedPages(rangesToPages(updated));
  };
  const updateRange = (i, key, val) => {
    const updated = pageRanges.map((item, idx) => idx === i ? { ...item, [key]: val } : item);
    setPageRanges(updated);
    setRangeErrors(validateRanges(updated));
    setSelectedPages(rangesToPages(updated));
  };
  const rangeErrorShown = (i) => !!(rangeErrors[i]?.start || rangeErrors[i]?.end);

  // A tile's state. "Removed" (red) is the editor's: the unit had something
  // memorized when the editor opened and has nothing now.
  const unitState = (range, pagesStart, pagesEnd, removedByVerses = false) => {
    const state = coverageOf(coverage, range);
    const isFull = state === 'full';
    const isPartial = state === 'partial';
    const isRemoved = editor && state === 'none' && (removedByVerses
      ? coverageOf(origCoverage, range) !== 'none'
      : countIn(origPages, pagesStart, pagesEnd) > 0);
    return { isFull, isPartial, isRemoved };
  };
  const pressed = ({ isFull, isPartial }) => (isFull ? true : isPartial ? 'mixed' : false);
  // What a tile is called: its unit, and in the editor what is happening to it,
  // which is otherwise only a colour.
  const tileName = (name, s, pct) => (
    !editor ? name
      : s.isRemoved ? t('onboarding.tileRemoved', { unit: name })
        : s.isPartial ? t('onboarding.tilePartial', { unit: name, pct })
          : name);
  const pctBadge = (s, pct) => (editor && s.isPartial && (
    <>{' '}<span className="text-xs leading-none font-medium" aria-hidden="true">{t('common.percent', { n: pct })}</span></>
  ));

  const fullJuzCount = JUZ_RANGES.filter(({ start, end }) => countIn(selectedPages, start, end) === (end - start + 1)).length;
  const fullSurahCount = SURAH_PAGES.filter(s => coverageOf(coverage, surahOrdRange(s.number)) === 'full').length;
  const fullHizbCount = HIZB_RANGES.filter(({ hizb }) => coverageOf(coverage, hizbOrdRange(hizb)) === 'full').length;
  const fullRubCount = RUB_RANGES.filter(({ rub }) => coverageOf(coverage, rubOrdRange(rub)) === 'full').length;
  const allJuzSelected = fullJuzCount === JUZ_RANGES.length;
  const selectAll = () => setSelectedPages(allJuzSelected ? new Set() : new Set(Array.from({ length: 604 }, (_, i) => i + 1)));
  // What is picked, in the units of the tab that is showing, and the one shortcut
  // each tab may have at the other end.
  const footer = (count, key, action) => (
    <div className="mt-3 min-h-9 flex items-center justify-between gap-3">
      <p role="status" className="text-sm text-ink-2">{count > 0 ? t(key, { count }) : ''}</p>
      {action}
    </div>
  );
  const squareTile = 'aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 text-sm font-semibold tabular-nums';

  return (
    <div>
      <Segmented
        full
        label={t('onboarding.selectMode')}
        value={selectionMode}
        onChange={handleTabSwitch}
        options={MODES.map(({ mode, labelKey }) => ({ value: mode, label: t(labelKey) }))}
        className="mb-4"
      />

      {selectionMode === 'juz' && (
        <>
          <div className="grid gap-2 grid-cols-5 min-[360px]:grid-cols-6 sm:grid-cols-10">
            {JUZ_RANGES.map(({ juz, start, end }) => {
              const size = end - start + 1;
              const sel = pagesCovered(coverage, start, end);
              const s = {
                isFull: countIn(selectedPages, start, end) === size,
                isPartial: sel > 0 && countIn(selectedPages, start, end) < size,
                isRemoved: editor && sel === 0 && countIn(origPages, start, end) > 0,
              };
              const pct = percent(sel / size);
              return (
                <button
                  key={juz}
                  type="button"
                  data-tile-id={juz}
                  onPointerDown={(e) => ds.start(e, juz, toggleJuz)}
                  onClick={() => ds.handleClick(juz, toggleJuz)}
                  aria-pressed={pressed(s)}
                  aria-label={tileName(t('common.juzN', { n: juz }), s, pct)}
                  className={`${squareTile} ${tileClass(s)}`}
                >
                  <span>{fmtNum(juz)}</span>
                  {pctBadge(s, pct)}
                </button>
              );
            })}
          </div>
          {footer(fullJuzCount, 'onboarding.juzSelected', (
            <Button variant="ghost" size="sm" className="-me-3" onClick={selectAll}>
              {allJuzSelected ? t('onboarding.deselectAll') : t('onboarding.selectAll')}
            </Button>
          ))}
        </>
      )}

      {selectionMode === 'hizb' && (
        <>
          <div className="grid gap-2 grid-cols-5 min-[360px]:grid-cols-6 sm:grid-cols-10">
            {HIZB_RANGES.map(({ hizb, start, end }) => {
              const range = hizbOrdRange(hizb);
              const s = unitState(range, start, end);
              const pct = editor ? verseCoveragePct(coverage, range) : 0;
              return (
                <button
                  key={hizb}
                  type="button"
                  data-tile-id={hizb}
                  onPointerDown={(e) => ds.start(e, hizb, toggleHizb)}
                  onClick={() => ds.handleClick(hizb, toggleHizb)}
                  aria-pressed={pressed(s)}
                  aria-label={tileName(t('common.hizbN', { n: hizb }), s, pct)}
                  className={`${squareTile} ${tileClass(s)}`}
                >
                  <span>{fmtNum(hizb)}</span>
                  {pctBadge(s, pct)}
                </button>
              );
            })}
          </div>
          {footer(fullHizbCount, 'onboarding.hizbSelected')}
        </>
      )}

      {selectionMode === 'rub' && (
        <>
          {/* A Hizb to a row, its four quarters across: 240 loose tiles had to be
              read one number at a time to find one. */}
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-1.5">
            {HIZB_RANGES.map(({ hizb }) => (
              <div key={hizb} className="flex items-center gap-2">
                <span className="w-16 shrink-0 text-sm text-ink-2">{t('common.hizbN', { n: hizb })}</span>
                <div className="grow grid grid-cols-4 gap-1.5">
                  {RUB_RANGES.slice((hizb - 1) * 4, hizb * 4).map(({ rub, quarter, start, end }) => {
                    const range = rubOrdRange(rub);
                    const s = unitState(range, start, end);
                    return (
                      <button
                        key={rub}
                        type="button"
                        data-tile-id={rub}
                        onPointerDown={(e) => ds.start(e, rub, toggleRub)}
                        onClick={() => ds.handleClick(rub, toggleRub)}
                        aria-pressed={pressed(s)}
                        aria-label={tileName(t('onboarding.quarterHizbTooltip', { hizb, quarter }), s, editor ? verseCoveragePct(coverage, range) : 0)}
                        className={`h-9 pointer-coarse:h-11 rounded-lg text-sm font-semibold tabular-nums ${tileClass(s)}`}
                      >
                        {fmtNum(quarter)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {footer(fullRubCount, 'onboarding.quarterHizbSelected')}
        </>
      )}

      {selectionMode === 'surah' && (
        <>
          <div className="relative mb-3">
            <FiSearch className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              aria-label={t('onboarding.surahSearchPlaceholder')}
              placeholder={t('onboarding.surahSearchPlaceholder')}
              value={surahSearch}
              onChange={e => setSurahSearch(e.target.value)}
              className={`${inputCls} ps-10`}
            />
          </div>
          <div className="grid gap-2 grid-cols-2 sm:grid-cols-3">
            {filteredSurahs.map(surah => {
              const range = surahOrdRange(surah.number);
              // The editor's "removed" is against the VERSES held when it opened:
              // a surah's first and last pages are shared, so "a page of it was
              // memorized" would flag a surah none of whose verses were.
              const s = unitState(range, 0, -1, true);
              const pct = editor ? verseCoveragePct(coverage, range) : 0;
              const name = isArabic ? surah.arabic : surah.name;
              return (
                <button
                  key={surah.number}
                  type="button"
                  data-tile-id={surah.number}
                  onPointerDown={(e) => ds.start(e, surah.number, toggleSurah)}
                  onClick={() => ds.handleClick(surah.number, toggleSurah)}
                  aria-pressed={pressed(s)}
                  aria-label={tileName(`${fmtNum(surah.number)} ${name}`, s, pct)}
                  className={`min-h-11 px-3 py-2 rounded-xl flex items-center gap-2 text-start ${tileClass(s)}`}
                >
                  <span className="w-6 shrink-0 text-caption tabular-nums">{fmtNum(surah.number)}</span>{' '}
                  <span className="grow min-w-0 text-sm font-medium leading-tight wrap-break-word">{name}</span>
                  {pctBadge(s, pct)}
                </button>
              );
            })}
          </div>
          {filteredSurahs.length === 0 && <p className="py-6 text-center text-sm text-muted">{t('onboarding.surahNone')}</p>}
          {footer(fullSurahCount, 'onboarding.surahsSelected')}
        </>
      )}

      {selectionMode === 'range' && (
        <div className="space-y-2">
          {pageRanges.map((r, i) => {
            const field = (key, labelKey) => (
              <NumberInput
                value={r[key]}
                onChange={(text) => updateRange(i, key, text)}
                aria-label={t(labelKey)}
                aria-invalid={!!rangeErrors[i]?.[key]}
                aria-describedby={rangeErrorShown(i) ? `page-range-error-${i}` : undefined}
                placeholder={fmtNum(key === 'start' ? 1 : 604)}
                className={`${inputCls} text-center tabular-nums`}
              />
            );
            return (
              <div key={i}>
                <div className="flex items-center gap-2">
                  {field('start', 'onboarding.rangeStart')}
                  <span className="shrink-0 text-sm text-ink-2">{t('onboarding.to')}</span>
                  {field('end', 'onboarding.rangeEnd')}
                  <IconButton icon={FiX} variant="danger" label={t('tooltips.removeRange')} onClick={() => removeRange(i)} disabled={pageRanges.length === 1 && !r.start && !r.end} />
                </div>
                {rangeErrorShown(i) && (
                  <p id={`page-range-error-${i}`} className="mt-1 text-sm text-danger-ink">{t(rangeErrors[i]?.end || rangeErrors[i]?.start)}</p>
                )}
              </div>
            );
          })}
          <Button variant="ghost" size="sm" icon={FiPlus} className="-ms-3" onClick={addRange}>{t('onboarding.addRange')}</Button>
        </div>
      )}
    </div>
  );
}
