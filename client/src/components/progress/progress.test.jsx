import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { coverageFromProgress } from '../../utils/unitRanges';
import Badges from './Badges';
import ProgressMap from './ProgressMap';
import Summary from './Summary';

// Translation keys stand in for the text, with the values they are given.
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, o) => (o ? `${key}(${Object.values(o).join(',')})` : key), i18n: { language: 'en' } }),
}));

describe('Progress summary', () => {
  afterEach(cleanup);
  const props = { total: 127.5, percentage: 21.1, juzComplete: 5, surahsComplete: 4 };
  const estimate = { remainingPages: 476.5, dailyPages: 2, activeDaysPerWeek: 6, finishOn: new Date('2027-10-05') };

  it('names the pace the finish date rests on, rest days included', () => {
    render(<Summary {...props} estimate={estimate} />);
    expect(screen.getByText('Oct 2027')).toBeTruthy();
    expect(screen.getByText('progress.atPaceDays(2,6)')).toBeTruthy();
  });

  it('promises no finish date while new pages are paused, or once there are none left', () => {
    render(<Summary {...props} estimate={estimate} isPaused />);
    expect(screen.queryByText('progress.finishAround')).toBeNull();
    expect(screen.getByText('progress.paused')).toBeTruthy();
    cleanup();
    render(<Summary {...props} total={604} percentage={100} estimate={{ ...estimate, remainingPages: 0, finishOn: null }} />);
    expect(screen.queryByText('progress.finishAround')).toBeNull();
    expect(screen.getByText('progress.alreadyComplete')).toBeTruthy();
  });
});

describe('Progress badges', () => {
  afterEach(cleanup);

  it('ticks the earned ones and measures only the next', () => {
    render(<Badges pages={127.5} juz={5} streak={0} />);
    expect(screen.getAllByText('progress.earned')).toHaveLength(6); // 4 for pages, 2 for Juz
    expect(screen.getAllByRole('progressbar')).toHaveLength(3);
    expect(screen.getByText('progress.toGo.pages(172.5)')).toBeTruthy();
    expect(screen.getByText('progress.toGo.streak(3)')).toBeTruthy();
  });
});

describe('Progress map', () => {
  afterEach(cleanup);
  const coverage = coverageFromProgress(Array.from({ length: 31 }, (_, i) => i + 1)); // Juz 1 and half of Juz 2

  it('says how much of each Juz is known, and opens it in the mushaf', () => {
    render(<MemoryRouter><ProgressMap coverage={coverage} onEdit={() => {}} canEdit /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'progress.tileAll(common.juzN(1))' }).getAttribute('href')).toBe('/library?page=1');
    expect(screen.getByRole('link', { name: 'onboarding.tilePartial(common.juzN(2),50)' }).getAttribute('href')).toBe('/library?page=22');
    // Untouched Juz carry no "0%".
    expect(screen.getByRole('link', { name: 'progress.tileNone(common.juzN(3))' }).textContent).toBe('3');
  });

  it('lists the surahs begun, and all of them when asked', () => {
    render(<MemoryRouter><ProgressMap coverage={coverage} onEdit={() => {}} canEdit /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'progress.bySurah' }));
    expect(screen.getAllByRole('link')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'progress.showAllSurahs' }));
    expect(screen.getAllByRole('link')).toHaveLength(114);
  });
});
