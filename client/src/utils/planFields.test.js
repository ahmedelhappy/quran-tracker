import { describe, expect, it } from 'vitest';
import { accountFieldsOf, NEW_PLAN, planOf } from './planFields';

describe('the plan and the account', () => {
  it('reads an account without a plan as a new one', () => {
    expect(planOf(null)).toEqual(NEW_PLAN);
    expect(planOf({ name: 'Reader' })).toEqual(NEW_PLAN);
  });

  it('reads back what it writes', () => {
    const plan = { ...NEW_PLAN, pages: 2.5, offDays: [0, 5], direction: 'fromEnd', pace: 'strong', recent: 12 };
    expect(planOf(accountFieldsOf(plan))).toEqual(plan);
    const fixed = { ...NEW_PLAN, startPage: 50, pace: 'fixed', count: 8 };
    expect(planOf(accountFieldsOf(fixed))).toEqual(fixed);
  });

  it('drops the fixed number with a pace, and leaves the pace alone with a fixed number', () => {
    expect(accountFieldsOf({ ...NEW_PLAN, pace: 'light', count: 8 })).toMatchObject({ reviewIntensity: 'light', cycleReviewCount: null });
    expect(accountFieldsOf({ ...NEW_PLAN, pace: 'fixed', count: 8 })).not.toHaveProperty('reviewIntensity');
  });
});
