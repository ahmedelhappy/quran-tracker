import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import Tooltip from './Tooltip';

const bubble = () => document.querySelector('[data-tooltip]');
const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const over = (el) => fireEvent.pointerEnter(el, { pointerType: 'mouse' });
const out = (el) => fireEvent.pointerLeave(el, { pointerType: 'mouse' });
const Row = () => (
  <>
    <Tooltip label="Play"><button>▶</button></Tooltip>
    <Tooltip label="Stop"><button>■</button></Tooltip>
  </>
);

describe('Tooltip', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }); });
  afterEach(() => { cleanup(); wait(1000); vi.useRealTimers(); });

  const play = () => screen.getByRole('button', { name: 'Play' }).parentElement;
  const stop = () => screen.getByRole('button', { name: 'Stop' }).parentElement;

  it('waits for the mouse to rest, so passing over sets nothing off', () => {
    render(<Row />);
    over(play());
    wait(200);
    out(play());
    wait(1000);
    expect(bubble()).toBeNull();
    over(play());
    wait(400);
    expect(bubble().textContent).toBe('Play');
  });

  it('shows the neighbour at once while one is up, and never two', () => {
    render(<Row />);
    over(play());
    wait(400);
    out(play());
    over(stop());
    wait(0);
    expect(document.querySelectorAll('[data-tooltip]')).toHaveLength(1);
    expect(bubble().textContent).toBe('Stop');
  });

  it('goes away on Escape and on a press, and stays while the pointer is on it', () => {
    render(<Row />);
    over(play());
    wait(400);
    out(play());
    over(bubble()); // the portal is inside the trigger, as React sees it
    wait(500);
    expect(bubble()).not.toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(bubble()).toBeNull();

    over(stop());
    wait(400);
    expect(bubble()).not.toBeNull();
    fireEvent.pointerDown(stop());
    expect(bubble()).toBeNull();
  });

  it('is there at once for the keyboard, and gone with the focus', () => {
    // jsdom never reports :focus-visible; a real browser does for Tab focus.
    const matches = Element.prototype.matches;
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (sel) {
      return sel === ':focus-visible' ? true : matches.call(this, sel);
    });
    render(<Row />);
    act(() => { screen.getByRole('button', { name: 'Play' }).focus(); });
    expect(bubble().textContent).toBe('Play');
    act(() => { screen.getByRole('button', { name: 'Play' }).blur(); });
    expect(bubble()).toBeNull();
    spy.mockRestore();
  });

  it('is no business of a finger', () => {
    render(<Row />);
    fireEvent.pointerEnter(play(), { pointerType: 'touch' });
    wait(1000);
    expect(bubble()).toBeNull();
  });

  it('names the button, and only repeats the name for the eye', () => {
    render(<Row />);
    over(play());
    wait(400);
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
    expect(bubble().getAttribute('aria-hidden')).toBe('true');
  });
});
