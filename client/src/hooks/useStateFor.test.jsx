import { startTransition, useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useStateFor } from './useStateFor';

const open = (page = 1) => renderHook(() => {
  const [current, turnTo] = useState(page);
  const [value, set] = useStateFor(current, 'nothing');
  return { value, set, turnTo };
}).result;

describe('useStateFor', () => {
  it('keeps what was set, and answers a function with what it has', () => {
    const state = open();
    expect(state.current.value).toBe('nothing');
    act(() => state.current.set('a'));
    act(() => state.current.set((was) => `${was}b`));
    expect(state.current.value).toBe('ab');
  });

  it('starts over when its owner changes, and does not come back with it', () => {
    const state = open();
    act(() => state.current.set('marking'));
    act(() => state.current.turnTo(2));
    expect(state.current.value).toBe('nothing');
    act(() => state.current.turnTo(1));
    expect(state.current.value).toBe('nothing');
  });

  it('starts over in a transition, with an update waiting that changed nothing', () => {
    const state = open();
    // From the third time on, React keeps the update without rendering for it.
    for (let i = 0; i < 4; i++) act(() => state.current.set('marking'));
    act(() => startTransition(() => state.current.turnTo(2)));
    expect(state.current.value).toBe('nothing');
    act(() => state.current.turnTo(3));
    expect(state.current.value).toBe('nothing');
  });

  it('ignores a late answer from an earlier stay', () => {
    const state = open();
    const { set: setBefore } = state.current;
    act(() => state.current.turnTo(2));
    act(() => state.current.set('here'));
    act(() => setBefore('late'));
    expect(state.current.value).toBe('here');
  });
});
