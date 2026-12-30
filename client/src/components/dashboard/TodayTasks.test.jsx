import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emptyLedger, taskState, tick } from '../../utils/taskLedger';
import TodayTasks from './TodayTasks';

// Translation keys stand in for the text, with the values they are given.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, o) => (o ? `${key}(${Object.values(o).join(',')})` : key), i18n: { language: 'en' } }),
}));

const pages = (from, count) => Array.from({ length: count }, (_, i) => ({ pageNumber: from + i, surahs: [{ number: 2, name: 'Al-Baqarah' }] }));
const review = (pageNumber) => ({ type: 'review', pageNumber });
const show = (plan, { ledger = emptyLedger, reviewsTicked = 0, ...props } = {}) => {
  const marking = {
    stateOf: (task) => taskState(ledger, task),
    isDone: (task) => taskState(ledger, task).done,
    hasDone: ledger.done.size > 0,
    reviewsTicked,
    markingAll: false,
    onComplete: vi.fn(), onUndo: vi.fn(), completeAll: vi.fn(), onAlreadyKnow: vi.fn(),
  };
  render(<MemoryRouter><TodayTasks plan={{ stats: {}, ...plan }} marking={marking} isHafiz={false} isPaused={false} {...props} /></MemoryRouter>);
  return marking;
};
const rows = () => screen.queryAllByTestId('task-row').map((row) => Number(row.dataset.page));

describe("today's tasks", () => {
  afterEach(cleanup);

  it('counts what was done before the plan loaded, and what is ticked here', () => {
    show({ newPages: pages(50, 1), reviewPages: pages(1, 3), stats: { reviewsCompletedToday: 2, newPagesCompletedToday: 0.5 } }, { ledger: tick(emptyLedger, review(1)) });
    expect(screen.getByRole('status').textContent).toBe('dashboard.doneOf(4,7)');
  });

  it('shows five reviews left to do, and the rest on demand', () => {
    show({ reviewPages: pages(1, 9) }, { ledger: tick(emptyLedger, review(1)), reviewsTicked: 1 });
    expect(rows()).toEqual([1, 2, 3, 4, 5, 6]);
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.showAll(9)' }));
    expect(rows()).toHaveLength(9);
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.showLess' }));
    expect(rows()).toHaveLength(6);
  });

  it('names the two kinds of review only when there are both', () => {
    show({ recentReviewPages: pages(49, 1), reviewPages: pages(1, 2) });
    expect(screen.getAllByRole('list').map((list) => within(list).getAllByTestId('task-row').length)).toEqual([1, 2]);
    cleanup();
    show({ reviewPages: pages(1, 2) });
    expect(screen.getAllByRole('list')).toHaveLength(1);
  });

  it('marks every review that is left at once', () => {
    const { completeAll } = show({ reviewPages: pages(1, 4) }, { ledger: tick(emptyLedger, review(2)) });
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.markAll' }));
    expect(completeAll.mock.calls[0][0].map((task) => task.pageNumber)).toEqual([1, 3, 4]);
  });

  it('says why there are no new pages', () => {
    show({}, { isPaused: true });
    expect(screen.getByRole('link', { name: 'dashboard.resumeMem' }).getAttribute('href')).toBe('/settings?tab=memorization');
    cleanup();
    show({ stats: { targetNewPages: 0 }, continuationPage: { pageNumber: 12 } });
    expect(screen.getByRole('link', { name: 'dashboard.memorize' }).getAttribute('href')).toBe('/library?page=12');
  });

  it('offers more only once the day is done, and no new pages to who knows them all', () => {
    const more = { extraNewPages: pages(51, 1), extraReviewPages: pages(7, 1) };
    show({ newPages: pages(50, 1), ...more });
    expect(screen.queryByRole('button', { name: 'dashboard.wantMore' })).toBeNull();
    cleanup();
    show({ ...more, stats: { todayComplete: true } });
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.wantMore' }));
    expect(rows()).toEqual([51, 7]);
    cleanup();
    show({ ...more, stats: { todayComplete: true } }, { isHafiz: true });
    fireEvent.click(screen.getByRole('button', { name: 'dashboard.wantMore' }));
    expect(rows()).toEqual([7]);
  });
});
