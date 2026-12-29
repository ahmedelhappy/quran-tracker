import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEdgeScroller, createEdgeTurner, scrollStep } from './dragEdges';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('createEdgeTurner', () => {
  it('turns after a wait, then again and again while the pointer stays', () => {
    const turn = vi.fn();
    const turner = createEdgeTurner(turn);
    turner.at('next');
    vi.advanceTimersByTime(500);
    turner.at('next'); // it only wobbled: the wait goes on
    expect(turn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60);
    expect(turn.mock.calls).toEqual([['next']]);
    vi.advanceTimersByTime(1900);
    expect(turn).toHaveBeenCalledTimes(3);
  });

  it('does not turn for a pointer that passed by', () => {
    const turn = vi.fn();
    const turner = createEdgeTurner(turn);
    turner.at('next');
    vi.advanceTimersByTime(300);
    turner.at(null);
    vi.advanceTimersByTime(5000);
    turner.at('prev');
    vi.advanceTimersByTime(300);
    turner.stop();
    vi.advanceTimersByTime(5000);
    expect(turn).not.toHaveBeenCalled();
  });
});

describe('scrollStep', () => {
  it('is faster the closer to the edge, and still in the middle', () => {
    expect(scrollStep(300, 0, 600)).toBe(0);
    expect(scrollStep(20, 0, 600)).toBe(-9);
    expect(scrollStep(0, 0, 600)).toBe(-18);
    expect(scrollStep(-50, 0, 600)).toBe(-18);
    expect(scrollStep(590, 0, 600)).toBe(13.5);
  });
});

describe('createEdgeScroller', () => {
  const box = ({ max }) => ({
    scrollLeft: 0,
    scrollTop: 0,
    getBoundingClientRect: () => ({ left: 0, right: 400, top: 0, bottom: 400 }),
    scrollBy({ top }) { this.scrollTop = Math.min(max, this.scrollTop + top); },
  });

  it('scrolls frame by frame until it is against the edge', () => {
    const el = box({ max: 40 });
    const onScrolled = vi.fn();
    createEdgeScroller(() => el, onScrolled).at(200, 400);
    vi.advanceTimersByTime(1000);
    expect(el.scrollTop).toBe(40);
    expect(onScrolled).toHaveBeenCalledTimes(3); // 18, 36, 40
  });

  it('stops, and does nothing without a box to scroll', () => {
    const el = box({ max: 4000 });
    const scroller = createEdgeScroller(() => el, () => {});
    scroller.at(200, 400);
    scroller.stop();
    vi.advanceTimersByTime(1000);
    expect(el.scrollTop).toBe(0);
    expect(() => createEdgeScroller(() => null, () => {}).at(200, 400)).not.toThrow();
  });
});
