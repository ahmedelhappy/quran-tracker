import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authAPI } from '../services/api';
import { usePlanForm } from './usePlanForm';

const auth = { user: null, refreshUser: vi.fn() };
vi.mock('./useAuth', () => ({ useAuth: () => auth }));
vi.mock('./useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../services/api', () => ({ authAPI: { updateProfile: vi.fn().mockResolvedValue({}) } }));

const account = { dailyNewPages: 1, offDays: [5], memorizationDirection: 'fromStart', reviewIntensity: 'standard' };

describe('the plan being edited', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });
  const show = () => { auth.user = account; return renderHook(() => usePlanForm()); };

  it('counts as changed only while it differs from the account\'s', () => {
    const { result } = show();
    expect(result.current.isChanged).toBe(false);
    act(() => result.current.set({ pages: 2 }));
    expect(result.current.isChanged).toBe(true);
    act(() => result.current.set({ pages: 1 }));
    expect(result.current.isChanged).toBe(false);
    act(() => result.current.set({ count: 9 })); // the fixed number is not in use
    expect(result.current.isChanged).toBe(false);
  });

  it('keeps what is not saved yet when something else about the account changes', () => {
    const { result, rerender } = show();
    act(() => result.current.set({ pages: 5 }));
    auth.user = { ...account, pauseNewMemorization: true };
    rerender();
    expect(result.current.plan.pages).toBe(5);
    expect(result.current.isChanged).toBe(true);
  });

  it('starts over when the account\'s plan changes, and on Discard', () => {
    const { result, rerender } = show();
    act(() => result.current.set({ pages: 5 }));
    act(() => result.current.startOver());
    expect(result.current.plan.pages).toBe(1);
    act(() => result.current.set({ pages: 5 }));
    auth.user = { ...account, dailyNewPages: 3 };
    rerender();
    expect(result.current.plan.pages).toBe(3);
  });

  it('sends the start of the review cycle only when it moved', async () => {
    const { result } = show();
    act(() => result.current.set({ pages: 2 }));
    await act(() => result.current.save());
    expect(authAPI.updateProfile.mock.lastCall[0]).not.toHaveProperty('cycleReviewStartPage');
    expect(authAPI.updateProfile.mock.lastCall[0]).toMatchObject({ dailyNewPages: 2, reviewIntensity: 'standard', cycleReviewCount: null });
    act(() => result.current.set({ cycleStart: 50, pace: 'fixed', count: 7 }));
    await act(() => result.current.save());
    expect(authAPI.updateProfile.mock.lastCall[0]).toMatchObject({ cycleReviewStartPage: 50, cycleReviewCount: 7 });
    expect(authAPI.updateProfile.mock.lastCall[0]).not.toHaveProperty('reviewIntensity');
  });
});
