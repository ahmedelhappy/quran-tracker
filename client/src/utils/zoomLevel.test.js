import { describe, expect, it } from 'vitest';
import { clampZoom, stepFrom, ZOOM_MAX, ZOOM_MIN } from './zoomLevel';

describe('clampZoom', () => {
  it('keeps a level between the fit and the most', () => {
    expect(clampZoom(0.3)).toBe(ZOOM_MIN);
    expect(clampZoom(7)).toBe(ZOOM_MAX);
    expect(clampZoom(1.73456)).toBe(1.735);
  });
  it('takes what is all but the fit as the fit', () => {
    expect(clampZoom(1.019)).toBe(1);
    expect(clampZoom(1.02)).toBe(1.02);
  });
});

describe('stepFrom', () => {
  it('goes to the next step, from between two as well', () => {
    expect(stepFrom(1, 1)).toBe(1.25);
    expect(stepFrom(1.3, 1)).toBe(1.5);
    expect(stepFrom(1.3, -1)).toBe(1.25);
    expect(stepFrom(2.5, -1)).toBe(2);
  });
  it('stays at the ends', () => {
    expect(stepFrom(3, 1)).toBe(ZOOM_MAX);
    expect(stepFrom(1, -1)).toBe(ZOOM_MIN);
  });
});
