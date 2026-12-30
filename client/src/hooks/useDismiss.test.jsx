import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { useEscape, usePressOutside } from './useDismiss';

afterEach(cleanup);

function Menu({ isOpen, onClose, onKey }) {
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  usePressOutside([buttonRef, menuRef], onClose, isOpen);
  useEscape(onClose, isOpen);
  return (
    <div onKeyDown={onKey}>
      <button ref={buttonRef}>menu</button>
      {isOpen && <p ref={menuRef}>in it</p>}
      <p>elsewhere</p>
    </div>
  );
}

describe('putting a menu away', () => {
  it('hears a press outside of it and of its button, and nothing once it is closed', () => {
    const onClose = vi.fn();
    const { rerender } = render(<Menu isOpen onClose={onClose} />);
    fireEvent.pointerDown(screen.getByText('menu'));
    fireEvent.pointerDown(screen.getByText('in it'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(<Menu isOpen={false} onClose={onClose} />);
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    fireEvent.keyDown(screen.getByText('menu'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('spends the Escape that closes it, and no other key', () => {
    const [onClose, onKey] = [vi.fn(), vi.fn()];
    render(<Menu isOpen onClose={onClose} onKey={onKey} />);
    fireEvent.keyDown(screen.getByText('menu'), { key: 'a' });
    expect(onKey).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(screen.getByText('menu'), { key: 'Escape' });
    expect(onKey).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('always calls the newest handler', () => {
    const [first, second] = [vi.fn(), vi.fn()];
    const { rerender } = render(<Menu isOpen onClose={first} />);
    rerender(<Menu isOpen onClose={second} />);
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
