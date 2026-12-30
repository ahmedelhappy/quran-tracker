import { afterEach, describe, expect, it } from 'vitest';
import { inertOutside } from './inertOutside';

describe('inertOutside (M-12)', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('counts overlapping modals, so closing the top one does not wake what the lower one hid', () => {
    document.body.innerHTML = '<div id="page"></div><div id="sheet"></div><div id="confirm"></div>';
    const [page, sheet, confirm] = ['page', 'sheet', 'confirm'].map((id) => document.getElementById(id));
    const releaseSheet = inertOutside(sheet);
    expect(page.hasAttribute('inert')).toBe(true);
    const releaseConfirm = inertOutside(confirm);
    expect(sheet.hasAttribute('inert')).toBe(true);
    releaseConfirm();
    expect(sheet.hasAttribute('inert')).toBe(false);
    expect(page.hasAttribute('inert')).toBe(true);
    releaseSheet();
    expect(page.hasAttribute('inert')).toBe(false);
  });

  it('never wakes an element that was inert before it', () => {
    document.body.innerHTML = '<div id="asleep" inert></div><div id="dialog"></div>';
    const release = inertOutside(document.getElementById('dialog'));
    release();
    expect(document.getElementById('asleep').hasAttribute('inert')).toBe(true);
  });
});
