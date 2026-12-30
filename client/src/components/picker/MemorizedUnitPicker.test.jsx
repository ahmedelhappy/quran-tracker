import { useState, useEffect } from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { coverageFromProgress, hizbOrdRange, rubOrdRange, coverageOf } from '../../utils/unitRanges';
import MemorizedUnitPicker from './MemorizedUnitPicker';

// Translation keys stand in for the text, so the test needs no locale files. The
// share on a tile is a number in a sentence, so that one is written out.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, v) => (key === 'common.percent' ? `${v.n}%` : key), i18n: { language: 'en' } }),
}));
vi.mock('../Tooltip', () => ({ default: ({ children }) => children }));
vi.mock('../InfoHint', () => ({ default: () => null }));

// The selection the parent holds, read back after each render.
const seen = { coverage: [] };
function Harness({ initial = [], ...props }) {
  const [coverage, setCoverage] = useState(initial);
  useEffect(() => { seen.coverage = coverage; }, [coverage]);
  return <MemorizedUnitPicker {...props} coverage={coverage} setCoverage={setCoverage} />;
}

const tab = (key) => fireEvent.click(screen.getByRole('button', { name: key }));
const tile = (id) => document.querySelector(`[data-tile-id="${id}"]`);

describe('MemorizedUnitPicker (M-20)', () => {
  afterEach(cleanup);

  it('toggling a Juz keeps the part of a Hizb that falls mid-page', () => {
    render(<Harness />);
    tab('onboarding.byHizb');
    fireEvent.click(tile(2));
    expect(tile(2).getAttribute('aria-pressed')).toBe('true');
    tab('onboarding.byJuz');
    // Hizb 2 covers part of Juz 1 only: the Juz says so.
    expect(tile(1).getAttribute('aria-pressed')).toBe('mixed');
    fireEvent.click(tile(30));
    expect(tile(30).getAttribute('aria-pressed')).toBe('true');
    tab('onboarding.byHizb');
    expect(tile(2).getAttribute('aria-pressed')).toBe('true');
    expect(coverageOf(seen.coverage, hizbOrdRange(2))).toBe('full');
  });

  it('editing a range row keeps the sub-page selection too', () => {
    render(<Harness />);
    tab('onboarding.byHizb');
    fireEvent.click(tile(2));
    tab('onboarding.byRange');
    // The first row holds Hizb 2's whole pages; a second row adds Juz 30.
    fireEvent.click(screen.getByText('onboarding.addRange'));
    const [, , start, end] = screen.getAllByRole('textbox');
    fireEvent.change(start, { target: { value: '582' } });
    fireEvent.change(end, { target: { value: '604' } });
    expect(coverageOf(seen.coverage, hizbOrdRange(2))).toBe('full');
    expect(coverageOf(seen.coverage, hizbOrdRange(60))).toBe('full');
  });

  it('reports when its range rows become invalid and valid again', () => {
    const onRangeErrorsChange = vi.fn();
    render(<Harness onRangeErrorsChange={onRangeErrorsChange} />);
    tab('onboarding.byRange');
    const [start] = screen.getAllByRole('textbox');
    fireEvent.change(start, { target: { value: '700' } });
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(true);
    expect(document.getElementById('page-range-error-0')).not.toBeNull();
    fireEvent.change(start, { target: { value: '7' } });
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(false);
  });

  it('the editor marks what a change removes and shows each unit\'s share', () => {
    const pages = Array.from({ length: 21 }, (_, i) => i + 1);
    const original = coverageFromProgress(pages);
    render(<Harness initial={original} original={original} />);
    // All or nothing needs no figure: the colour and the pressed state say it.
    expect(tile(1).getAttribute('aria-pressed')).toBe('true');
    expect(tile(1).textContent).toBe('1');
    expect(tile(1).getAttribute('aria-label')).toBe('common.juzN');
    fireEvent.click(tile(1));
    expect(tile(1).getAttribute('aria-pressed')).toBe('false');
    expect(tile(1).textContent).toBe('1');
    expect(tile(1).className).toContain('bg-danger-soft');
    // Red alone would not say it: the name does too.
    expect(tile(1).getAttribute('aria-label')).toBe('onboarding.tileRemoved');
  });

  it('a partly memorized unit shows its share in the editor, and says it', () => {
    const pages = [1, 2, 3];
    const original = coverageFromProgress(pages);
    render(<Harness initial={original} original={original} />);
    expect(tile(1).getAttribute('aria-pressed')).toBe('mixed');
    expect(tile(1).textContent).toBe('1 14%'); // 3 of its 21 pages
    expect(tile(1).getAttribute('aria-label')).toBe('onboarding.tilePartial');
  });

  // Nothing is stored until Save, and Undo brings it back: no question asked.
  it('the editor takes a range row out at once', () => {
    const pages = [1, 2, 3, 10];
    const original = coverageFromProgress(pages);
    render(<Harness initial={original} original={original} />);
    tab('onboarding.byRange');
    expect(screen.getAllByRole('textbox').map((el) => el.value)).toEqual(['1', '3', '10', '10']);
    fireEvent.click(screen.getAllByRole('textbox')[0].parentElement.querySelector('button'));
    expect(screen.getAllByRole('textbox').map((el) => el.value)).toEqual(['10', '10']);
    expect(coverageOf(seen.coverage, { from: 1, to: 1 })).toBe('none');
  });

  it('a sweep across Juz tiles selects every tile it crosses, not just the last', () => {
    render(<Harness />);
    // jsdom has no layout: the pointer's x names the tile under it.
    const original = document.elementFromPoint;
    document.elementFromPoint = (x) => tile(Math.round(x / 10));
    try {
      fireEvent.pointerDown(tile(1), { button: 0, clientX: 10, clientY: 0 });
      for (const x of [20, 30, 40]) fireEvent.pointerMove(window, { clientX: x, clientY: 0 });
      fireEvent.pointerUp(window);
    } finally {
      document.elementFromPoint = original;
    }
    expect([1, 2, 3, 4].map((id) => tile(id).getAttribute('aria-pressed'))).toEqual(['true', 'true', 'true', 'true']);
  });

  it('removing one of two overlapping rows clears the other\'s error', () => {
    const onRangeErrorsChange = vi.fn();
    render(<Harness onRangeErrorsChange={onRangeErrorsChange} />);
    tab('onboarding.byRange');
    fireEvent.click(screen.getByText('onboarding.addRange'));
    const [s1, e1, s2, e2] = screen.getAllByRole('textbox');
    fireEvent.change(s1, { target: { value: '1' } });
    fireEvent.change(e1, { target: { value: '10' } });
    fireEvent.change(s2, { target: { value: '5' } });
    fireEvent.change(e2, { target: { value: '20' } });
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(screen.getAllByRole('textbox')[2].closest('.flex').querySelector('button'));
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(false);
    expect(document.getElementById('page-range-error-0')).toBeNull();
  });

  it('a quarter that only shares a page with a memorized one is not marked as removed', () => {
    const original = [rubOrdRange(125)]; // it ends on page 315, where rub 126 begins
    render(<Harness initial={original} original={original} />);
    tab('onboarding.byQuarterHizb');
    expect(tile(125).getAttribute('aria-pressed')).toBe('true');
    expect(tile(126).className).not.toContain('bg-danger-soft');
    fireEvent.click(tile(125));
    expect(tile(125).className).toContain('bg-danger-soft');
  });

  it('a wrong row goes with its tab, and does not keep the parent blocked', () => {
    const onRangeErrorsChange = vi.fn();
    render(<Harness onRangeErrorsChange={onRangeErrorsChange} />);
    tab('onboarding.byRange');
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: '700' } });
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(true);
    tab('onboarding.byJuz');
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(false);
  });

  it('says its rows have no errors once it is gone, so no parent stays blocked', () => {
    const onRangeErrorsChange = vi.fn();
    const { unmount } = render(<Harness onRangeErrorsChange={onRangeErrorsChange} />);
    tab('onboarding.byRange');
    fireEvent.change(screen.getAllByRole('textbox')[0], { target: { value: '700' } });
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(true);
    unmount();
    expect(onRangeErrorsChange).toHaveBeenLastCalledWith(false);
  });
});
