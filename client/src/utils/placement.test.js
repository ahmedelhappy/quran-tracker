import { beforeEach, describe, expect, it, vi } from 'vitest';
import { placeBeside } from './placement';

const anchorAt = (left, top) => ({ left, top, width: 40, height: 20, bottom: top + 20 });
const box = { width: 100, height: 50 };

describe('placeBeside', () => {
  beforeEach(() => {
    vi.stubGlobal('innerWidth', 500);
    vi.stubGlobal('innerHeight', 400);
    return () => vi.unstubAllGlobals();
  });

  it('is centred on its element, on the side asked for', () => {
    expect(placeBeside(anchorAt(200, 200), box, { side: 'top', gap: 6 })).toEqual({ top: 144, left: 170, isAbove: true, centre: 50 });
    expect(placeBeside(anchorAt(200, 200), box, { side: 'bottom', gap: 6 })).toMatchObject({ top: 226, isAbove: false });
  });

  it('goes to the other side when there is no room on that one', () => {
    expect(placeBeside(anchorAt(200, 60), box, { side: 'top', gap: 6 })).toMatchObject({ top: 86, isAbove: false });
    expect(placeBeside(anchorAt(200, 350), box, { side: 'bottom', gap: 6 })).toMatchObject({ top: 294, isAbove: true });
  });

  it('stays below when there is room on neither side', () => {
    const tall = { width: 100, height: 390 };
    expect(placeBeside(anchorAt(200, 200), tall, { side: 'bottom', gap: 6 }).isAbove).toBe(false);
    expect(placeBeside(anchorAt(200, 200), tall, { side: 'top', gap: 6 }).isAbove).toBe(false);
  });

  it('keeps inside the window, and says where its element is then', () => {
    expect(placeBeside(anchorAt(0, 200), box, { side: 'top', gap: 6 })).toMatchObject({ left: 8, centre: 12 });
    expect(placeBeside(anchorAt(460, 200), box, { side: 'top', gap: 6 })).toMatchObject({ left: 392, centre: 88 });
  });
});
