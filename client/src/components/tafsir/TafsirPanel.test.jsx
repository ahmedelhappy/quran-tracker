import { render, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { ReaderContext } from '../../hooks/reader/readerContext';
import { fetchTafsir, findTafsirRun } from '../../services/tafsir';
import TafsirPanel from './TafsirPanel';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, vars) => (vars ? `${key} ${Object.values(vars).join('-')}` : key), i18n: { language: 'en', dir: () => 'ltr' } }),
}));
vi.mock('../Tooltip', () => ({ default: ({ children }) => children }));
vi.mock('../InfoHint', () => ({ default: () => null }));
vi.mock('../../services/tafsir', () => ({ fetchTafsir: vi.fn(), findTafsirRun: vi.fn() }));

const verse = { verseKey: '3:2', page: 50, id: 295, surahNumber: 3, ayahNumber: 2, textUthmani: 'نص' };
const panel = ({ isWide = true, ...tafsir } = {}) => (
  <ReaderContext value={{
    names: { isArabic: false, verse: () => 'ref' },
    layout: { isWide },
    recitation: { playingOrd: null, isPlaying: false, toggleVerse: vi.fn() },
    stepVerse: vi.fn(),
    tafsir: {
      verse, verseKey: '3:2', ord: 295, edition: 'saadi', setEdition: vi.fn(), width: 400, setWidth: vi.fn(),
      dialog: { dialogProps: {}, titleId: 't' }, close: vi.fn(), ...tafsir,
    },
  }}>
    <TafsirPanel />
  </ReaderContext>
);
const answer = (text, run = { from: 2, to: 2 }) => {
  fetchTafsir.mockResolvedValue(text);
  findTafsirRun.mockResolvedValue(run);
};
const handle = () => screen.getByTestId('tafsir-resize');
const press = (clientX) => fireEvent.pointerDown(handle(), { button: 0, clientX });
const move = (clientX) => fireEvent.pointerMove(handle(), { clientX });

afterEach(cleanup);

describe('the commentary', () => {
  it('is shown as paragraphs', async () => {
    answer('first line\nsecond line\n\nthird');
    render(panel());
    await waitFor(() => expect(screen.getByTestId('tafsir-text').querySelectorAll('p')).toHaveLength(3));
    expect(screen.queryByTestId('tafsir-run')).toBeNull();
  });

  it('says so when the text is that of a whole passage', async () => {
    answer('on the passage', { from: 1, to: 4 });
    render(panel());
    expect((await screen.findByTestId('tafsir-run')).textContent).toBe('library.tafsirCovers 1-4');
  });

  it('says that it failed, and reads it again on Retry', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fetchTafsir.mockRejectedValueOnce(new Error('no'));
    render(panel());
    fireEvent.click(await screen.findByRole('button', { name: 'common.retry' }));
    answer('text');
    await screen.findByTestId('tafsir-text');
  });

  it('asks for a verse to be picked when none is', () => {
    render(panel({ verse: null, verseKey: null, ord: null }));
    expect(screen.getByTestId('tafsir-empty')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'tooltips.nextVerse' }).disabled).toBe(true);
  });
});

describe('the resize handle (M-10, M-20)', () => {
  it('shows the width while it is dragged and commits once, on release', () => {
    const setWidth = vi.fn();
    render(panel({ setWidth }));
    press(1000);
    move(960);
    move(940);
    expect(handle().getAttribute('aria-valuenow')).toBe('460');
    expect(setWidth).not.toHaveBeenCalled();
    fireEvent.pointerUp(handle(), { clientX: 940 });
    expect(setWidth.mock.calls).toEqual([[460]]);
  });

  it('a drag that is called off, or whose panel stops being a column, changes nothing', () => {
    const setWidth = vi.fn();
    const { rerender } = render(panel({ setWidth }));
    press(1000);
    move(900);
    fireEvent.lostPointerCapture(handle());
    expect(handle().getAttribute('aria-valuenow')).toBe('400');
    press(1000);
    move(900);
    rerender(panel({ setWidth, isWide: false }));
    rerender(panel({ setWidth }));
    expect(handle().getAttribute('aria-valuenow')).toBe('400');
    expect(setWidth).not.toHaveBeenCalled();
  });

  it('moves with the arrows the way they point, and spends those keys', () => {
    const setWidth = vi.fn();
    const onKeyDown = vi.fn();
    render(<div onKeyDown={onKeyDown}>{panel({ setWidth })}</div>);
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    fireEvent.keyDown(handle(), { key: 'ArrowRight', shiftKey: true });
    fireEvent.keyDown(handle(), { key: 'Home' });
    expect(setWidth.mock.calls).toEqual([[416], [336], [300]]);
    expect(onKeyDown).not.toHaveBeenCalled();
    fireEvent.keyDown(handle(), { key: 'Tab' });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
  });
});
