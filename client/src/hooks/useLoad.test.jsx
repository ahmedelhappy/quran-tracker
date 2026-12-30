import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useLoad } from './useLoad';

// A read that answers when the test says so.
const deferred = () => {
  const calls = [];
  const read = vi.fn(() => new Promise((resolve, reject) => { calls.push({ resolve, reject }); }));
  return { read, calls };
};
const offline = Object.assign(new Error('offline'), { isAxiosError: true });

describe('useLoad', () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it('says it is loading until the answer is in', async () => {
    const { read, calls } = deferred();
    const { result } = renderHook(() => useLoad(read, 'things'));
    expect(result.current).toMatchObject({ data: null, isLoading: true, failure: null });
    await act(async () => calls[0].resolve('one'));
    expect(result.current).toMatchObject({ data: 'one', isLoading: false, failure: null });
  });

  it('keeps what it has while it reads again, and when that fails', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { read, calls } = deferred();
    const { result } = renderHook(() => useLoad(read, 'things'));
    await act(async () => calls[0].resolve('one'));
    act(() => result.current.reload());
    expect(result.current).toMatchObject({ data: 'one', isLoading: true, failure: null });
    await act(async () => calls[1].reject(offline));
    expect(result.current).toMatchObject({ data: 'one', isLoading: false, failure: 'request' });
  });

  it('drops an answer that a newer read has overtaken', async () => {
    const week = deferred();
    const all = deferred();
    const { result, rerender } = renderHook(({ read }) => useLoad(read, 'things'), { initialProps: { read: week.read } });
    rerender({ read: all.read });
    await act(async () => all.calls[0].resolve('all time'));
    await act(async () => week.calls[0].resolve('this week'));
    expect(result.current).toMatchObject({ data: 'all time', isLoading: false });
  });
});
