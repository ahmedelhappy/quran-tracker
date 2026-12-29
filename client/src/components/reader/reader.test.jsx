import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import AudioSettings from './AudioSettings';
import { PageFoot } from './PageFurniture';
import VerseActions from './VerseActions';
import { ordOf } from '../../utils/verseIndex';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, vars) => (vars ? `${key} ${Object.values(vars).join(' ')}` : key), i18n: { language: 'en', dir: () => 'ltr' } }),
}));

afterEach(cleanup);

const button = (name) => screen.getByRole('button', { name });

describe('VerseActions', () => {
  const props = {
    title: 'Aal-Imran · Verse 2', playing: false, playLabel: 'play', onPlay: vi.fn(), onPrev: vi.fn(), onNext: vi.fn(),
    tafsirLabel: 'tafsir', onTafsir: vi.fn(), annotate: true, busy: false, colors: {}, onColor: vi.fn(), note: false,
    onNote: vi.fn(), hard: 'none', hardLabel: 'hard', onHard: vi.fn(), onClose: vi.fn(),
  };

  it('on a phone the colours take the place of the buttons, and focus goes with them', () => {
    const onColor = vi.fn();
    render(<VerseActions {...props} layout="docked" onColor={onColor} />);
    fireEvent.click(button('library.act.highlight'));
    expect(document.activeElement).toBe(button('library.annotations.colorYellow'));
    expect(screen.queryByRole('button', { name: 'library.tafsir' })).toBeNull();
    fireEvent.click(button('library.annotations.colorGreen'));
    expect(onColor).toHaveBeenCalledWith('green');
    expect(document.activeElement).toBe(button('library.act.highlight'));
  });

  it('says when a colour covers only some of a run of verses', () => {
    render(<VerseActions {...props} layout="bar" onPrev={undefined} onNext={undefined} note={null} colors={{ blue: 'some', pink: 'all' }} onClearColors={vi.fn()} />);
    expect(button(/library.span.partly library.annotations.colorBlue/).getAttribute('aria-pressed')).toBe('mixed');
    expect(button('library.annotations.colorPink').getAttribute('aria-pressed')).toBe('true');
    expect(button('library.annotations.colorYellow').getAttribute('aria-pressed')).toBe('false');
    // A note belongs to one verse: a run has none, and nothing to step.
    expect(screen.queryByRole('button', { name: /Note$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'tooltips.nextVerse' })).toBeNull();
  });

  it('keeps the pause within reach while another verse is being recited', () => {
    const onPauseOther = vi.fn();
    render(<VerseActions {...props} layout="docked" onPauseOther={onPauseOther} />);
    fireEvent.click(button('tooltips.pause'));
    expect(onPauseOther).toHaveBeenCalledTimes(1);
  });

  it('offers only what works without an account when signed out', () => {
    render(<VerseActions {...props} layout="docked" annotate={false} />);
    expect(within(screen.getByRole('group')).getAllByRole('button').map((b) => b.textContent).filter(Boolean)).toEqual(['library.act.play', 'library.tafsir']);
  });
});

describe('PageFoot', () => {
  const memorized = { load: 'ready', done: false, pct: null, saving: false, onToggle: vi.fn(), onRetry: vi.fn() };
  const foot = (over) => render(<PageFoot page={50} fmtNum={String} memorized={{ ...memorized, ...over }} hard={{ on: false, disabled: false, onToggle: vi.fn() }} />);

  it('says the state of the page in words', () => {
    foot();
    expect(button(/^library.foot.mark library.pageInfoLabel 50$/)).toBeTruthy();
    cleanup(); foot({ done: true });
    expect(button(/^library.foot.done/)).toBeTruthy();
    cleanup(); foot({ done: true, pct: 50 });
    expect(button(/^library.foot.partly 50/)).toBeTruthy();
  });

  it('cannot be pressed on a guess: disabled while loading, a retry after a failure', () => {
    foot({ load: 'loading' });
    expect(button(/^library.foot.mark library/).disabled).toBe(true);
    cleanup();
    const onRetry = vi.fn();
    foot({ load: 'error', onRetry });
    fireEvent.click(button('library.foot.failed'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('AudioSettings', () => {
  const repeat = {
    mode: 'range', onMode: vi.fn(), verse: 3, onVerse: vi.fn(), start: ordOf(3, 2), end: ordOf(3, 5), onRange: vi.fn(),
    inRange: 1, onInRange: vi.fn(), whole: 3, onWhole: vi.fn(), onPlay: vi.fn(),
  };
  const settings = (over) => render(
    <AudioSettings compact fmtNum={String} reciter="alafasy" onReciter={vi.fn()} speed={1} onSpeed={vi.fn()} pause="natural" onPause={vi.fn()} repeat={{ ...repeat, ...over }} />
  );

  it('a passage can never end before it starts', () => {
    const onRange = vi.fn();
    settings({ onRange });
    fireEvent.change(screen.getByLabelText('library.audio.rangeFrom: library.audio.verseNumber'), { target: { value: '9' } });
    expect(onRange).toHaveBeenLastCalledWith(ordOf(3, 9), ordOf(3, 9));
    fireEvent.change(screen.getByLabelText('library.audio.rangeTo: library.audio.verseNumber'), { target: { value: '1' } });
    expect(onRange).toHaveBeenLastCalledWith(ordOf(3, 1), ordOf(3, 1));
  });

  it('a shorter surah keeps the verse inside it', () => {
    const onRange = vi.fn();
    settings({ start: ordOf(2, 280), end: ordOf(2, 286), onRange });
    fireEvent.change(screen.getByLabelText('library.audio.rangeFrom'), { target: { value: '1' } });
    expect(onRange).toHaveBeenLastCalledWith(ordOf(1, 7), ordOf(2, 286));
  });

  it('shows the counts only for the repeat they belong to', () => {
    settings({ mode: 'off' });
    expect(screen.queryByRole('group', { name: 'library.audio.repeatEachVerse' })).toBeNull();
    cleanup(); settings({ mode: 'verse' });
    expect(screen.getByRole('group', { name: 'library.audio.times' })).toBeTruthy();
    cleanup(); settings();
    expect(screen.getByRole('group', { name: 'library.audio.repeatWholeRange' })).toBeTruthy();
  });
});
