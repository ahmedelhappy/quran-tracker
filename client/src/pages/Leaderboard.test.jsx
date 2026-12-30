import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { authAPI, leaderboardAPI } from '../services/api';
import Leaderboard from './Leaderboard';

const auth = { user: { displayName: '', leaderboardOptIn: false }, updateUser: vi.fn() };
const showToast = vi.fn();
vi.mock('../hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('../hooks/useToast', () => ({ useToast: () => ({ showToast }) }));
vi.mock('../utils/reportError', () => ({ reportLoadFailure: () => 'request', reportError: vi.fn() }));
vi.mock('../services/api', () => ({ authAPI: { updateProfile: vi.fn() }, leaderboardAPI: { get: vi.fn() } }));
// Translation keys stand in for the text, so the test needs no locale files.
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }));
vi.mock('../components/ui/PageShell', () => ({ default: ({ children }) => <main>{children}</main> }));

const entry = (rank, displayName, pages, isMe = false) => ({ rank, displayName, pages, streak: 3, isMe });
const answer = (data) => leaderboardAPI.get.mockResolvedValue({ data: { data } });
const cellsOf = (row) => [...row.children].map((c) => c.textContent);

describe('Leaderboard', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('is a table: a heading to every column, and a row headed by its person', async () => {
    answer({ entries: [entry(1, 'Amina', 604), entry(2, 'Bilal', 40, true)], me: entry(2, 'Bilal', 40, true), meInTop: true });
    render(<Leaderboard />);
    const table = await screen.findByRole('table');
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'leaderboard.rank', 'leaderboard.player', 'leaderboard.streak', 'leaderboard.pages',
    ]);
    const [, first, second] = within(table).getAllByRole('row');
    expect(cellsOf(first)).toEqual(['1', 'Amina', '3', '604']);
    // The reader's own row is said, not only tinted.
    expect(within(second).getByRole('rowheader').textContent).toContain('leaderboard.you');
    expect(table.querySelector('tfoot')).toBeNull();
  });

  it('adds the reader\'s own place under the board when it is below the ones listed', async () => {
    answer({ entries: [entry(1, 'Amina', 604)], me: entry(57, 'Bilal', 4, true), meInTop: false });
    render(<Leaderboard />);
    const table = await screen.findByRole('table');
    expect(cellsOf(table.querySelector('tfoot tr'))[0]).toBe('57');
  });

  it('has no streak column this week', async () => {
    answer({ entries: [entry(1, 'Amina', 4)], me: null, meInTop: false });
    render(<Leaderboard />);
    await screen.findByRole('table');
    fireEvent.click(screen.getByRole('button', { name: 'leaderboard.thisWeek' }));
    await vi.waitFor(() => expect(screen.getAllByRole('columnheader')).toHaveLength(3));
    expect(leaderboardAPI.get).toHaveBeenLastCalledWith('week');
  });

  it('asks for a public name before joining, and says what is wrong with it under the field', async () => {
    answer({ entries: [], me: null, meInTop: false });
    render(<Leaderboard />);
    fireEvent.click(screen.getByRole('button', { name: 'leaderboard.joinButton' }));
    const name = screen.getByRole('textbox');
    expect(document.activeElement).toBe(name);
    fireEvent.change(name, { target: { value: 'ab' } });
    fireEvent.submit(name.closest('form'));
    expect(authAPI.updateProfile).not.toHaveBeenCalled();
    expect(name.getAttribute('aria-invalid')).toBe('true');
    expect(document.getElementById(name.getAttribute('aria-describedby')).textContent).toBe('settings.community.nameTooShort');
  });
});
