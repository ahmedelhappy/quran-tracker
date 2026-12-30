import { describe, expect, it } from 'vitest';
import { anchorAt, driftOf, middleOf } from './pageAnchor';

const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height });
const element = (rect) => ({ isConnected: true, rect, getBoundingClientRect() { return this.rect; } });
const root = (...canvases) => ({ querySelectorAll: () => canvases });

describe('a point on the page', () => {
  it('is found again after the page has grown', () => {
    const canvas = element(box(100, 0, 200, 400));
    const anchor = anchorAt(root(canvas), { x: 150, y: 300 });
    canvas.rect = box(100, 0, 400, 800);
    expect(driftOf(anchor, { x: 150, y: 300 })).toEqual({ x: 50, y: 300 });
  });
  it('belongs to the nearest page of a spread', () => {
    const [left, right] = [element(box(0, 0, 100, 100)), element(box(120, 0, 100, 100))];
    expect(anchorAt(root(left, right), { x: 105, y: 5 }).canvas).toBe(left);
    expect(anchorAt(root(left, right), { x: 115, y: 5 }).canvas).toBe(right);
  });
  it('is none while there is no page, and moves nothing once its page is gone', () => {
    expect(anchorAt(root(), { x: 0, y: 0 })).toBeNull();
    expect(anchorAt(root(element(box(0, 0, 0, 0))), { x: 0, y: 0 })).toBeNull();
    const canvas = element(box(0, 0, 10, 10));
    const anchor = anchorAt(root(canvas), { x: 5, y: 5 });
    canvas.isConnected = false;
    expect(driftOf(anchor, { x: 90, y: 90 })).toEqual({ x: 0, y: 0 });
  });
});

describe('middleOf', () => {
  const pane = (rect) => ({ clientLeft: 0, clientTop: 0, clientWidth: rect.width, clientHeight: rect.height, getBoundingClientRect: () => rect });
  it('is the middle of the part in the window', () => {
    expect(middleOf(pane(box(0, -100, 200, 300)))).toEqual({ x: 100, y: 100 });
    expect(middleOf(pane(box(0, window.innerHeight - 100, 200, 300))).y).toBe(window.innerHeight - 50);
  });
  it('is the middle of the box when none of it is', () => {
    expect(middleOf(pane(box(0, -500, 200, 300))).y).toBe(-350);
  });
});
