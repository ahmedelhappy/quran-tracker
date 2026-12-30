import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ReaderContext } from '../../hooks/reader/readerContext';
import { ordOf } from '../../utils/verseIndex';
import DockedActions from './actions/DockedActions';
import LineActions from './actions/LineActions';
import PageFoot from './PageFoot';
import RecitationSettings from './recitation/RecitationSettings';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, vars) => (vars ? `${key} ${Object.values(vars).join(' ')}` : key), i18n: { language: 'en', dir: () => 'ltr' } }),
}));

afterEach(cleanup);

const button = (name) => screen.getByRole('button', { name });

describe('the actions of what is picked', () => {
  const marks = {
    isBusy: false, onRetry: null, colors: {}, isColored: false, onColor: vi.fn(),
    note: { isThere: false, onPress: vi.fn() }, hard: { cover: 'none', label: 'hard', onPress: vi.fn() },
  };
  const verse = {
    title: 'Aal-Imran · Verse 2', play: { isPlaying: false, label: 'play', onPress: vi.fn(), onPauseOther: null },
    steps: { isFirst: false, isLast: false, onStep: vi.fn() }, tafsir: { label: 'tafsir', onPress: vi.fn() }, marks,
  };

  it('on a phone the colours take the place of the buttons, and focus goes with them', () => {
    const onColor = vi.fn();
    render(<DockedActions actions={{ ...verse, marks: { ...marks, onColor } }} onClose={vi.fn()} />);
    fireEvent.click(button('library.act.highlight'));
    expect(document.activeElement).toBe(button('library.annotations.colorYellow'));
    expect(screen.queryByRole('button', { name: 'library.tafsir' })).toBeNull();
    fireEvent.click(button('library.annotations.colorGreen'));
    expect(onColor).toHaveBeenCalledWith('green');
    expect(document.activeElement).toBe(button('library.act.highlight'));
  });

  it('says when a colour covers only some of a run of verses', () => {
    const run = { ...verse, steps: null, marks: { ...marks, note: null, colors: { blue: 'some', pink: 'all' }, isColored: true, onClear: vi.fn() } };
    render(<LineActions layout="bar" actions={run} onClose={vi.fn()} />);
    expect(button(/library.span.partly library.annotations.colorBlue/).getAttribute('aria-pressed')).toBe('mixed');
    expect(button('library.annotations.colorPink').getAttribute('aria-pressed')).toBe('true');
    expect(button('library.annotations.colorYellow').getAttribute('aria-pressed')).toBe('false');
    // A note belongs to one verse: a run has none, and nothing to step.
    expect(screen.queryByRole('button', { name: /Note$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'tooltips.nextVerse' })).toBeNull();
  });

  it('keeps the pause within reach while another verse is being recited', () => {
    const onPauseOther = vi.fn();
    render(<DockedActions actions={{ ...verse, play: { ...verse.play, onPauseOther } }} onClose={vi.fn()} />);
    fireEvent.click(button('tooltips.pause'));
    expect(onPauseOther).toHaveBeenCalledTimes(1);
  });

  it('offers only what works without an account when signed out', () => {
    render(<DockedActions actions={{ ...verse, marks: null }} onClose={vi.fn()} />);
    expect(within(screen.getByRole('group')).getAllByRole('button').map((b) => b.textContent).filter(Boolean)).toEqual(['library.act.play', 'library.tafsir']);
  });
});

describe('PageFoot', () => {
  const memorized = { load: 'ready', pages: new Set(), partial: new Map(), saving: false, toggle: vi.fn(), retry: vi.fn() };
  const foot = (over, signedIn = true) => render(
    <ReaderContext value={{
      signedIn, memorized: { ...memorized, ...over }, marking: { on: false },
      marks: { saving: false, find: () => undefined, toggleHard: vi.fn() }, annotations: { isKnown: () => true },
    }}>
      <PageFoot page={50} />
    </ReaderContext>,
  );

  it('says the state of the page in words', () => {
    foot();
    expect(button(/^library.foot.mark library.pageInfoLabel 50$/)).toBeTruthy();
    cleanup(); foot({ pages: new Set([50]) });
    expect(button(/^library.foot.done/)).toBeTruthy();
    cleanup(); foot({ pages: new Set([50]), partial: new Map([[50, 0.5]]) });
    expect(button(/^library.foot.partly 50/)).toBeTruthy();
  });

  it('cannot be pressed on a guess: disabled while loading, a retry after a failure', () => {
    foot({ load: 'loading' });
    expect(button(/^library.foot.mark library/).disabled).toBe(true);
    cleanup();
    const retry = vi.fn();
    foot({ load: 'error', retry });
    fireEvent.click(button('library.foot.failed'));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('has only the number for a visitor', () => {
    foot({}, false);
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.getByText('50')).toBeTruthy();
  });
});

describe('RecitationSettings', () => {
  const pickSpan = vi.fn();
  const settings = (over) => {
    pickSpan.mockClear();
    const repeat = { mode: 'range', verse: 3, start: ordOf(3, 2), end: ordOf(3, 5), each: 1, whole: 3, ...over };
    render(
      <ReaderContext value={{
        layout: { isWide: false, closeSheet: vi.fn() }, selection: { setSpan: vi.fn() }, pickSpan,
        recitation: { reciter: 'ar.alafasy', setReciter: vi.fn(), rate: 1, setRate: vi.fn(), pauseStyle: 'natural', setPauseStyle: vi.fn(), repeat, setRepeat: vi.fn(), playPassage: vi.fn() },
      }}>
        <RecitationSettings />
      </ReaderContext>,
    );
  };

  it('a passage can never end before it starts', () => {
    settings();
    fireEvent.change(screen.getByLabelText('library.audio.rangeFrom: library.audio.verseNumber'), { target: { value: '9' } });
    expect(pickSpan).toHaveBeenLastCalledWith(ordOf(3, 9), ordOf(3, 9));
    fireEvent.change(screen.getByLabelText('library.audio.rangeTo: library.audio.verseNumber'), { target: { value: '1' } });
    expect(pickSpan).toHaveBeenLastCalledWith(ordOf(3, 1), ordOf(3, 1));
  });

  it('a shorter surah keeps the verse inside it', () => {
    settings({ start: ordOf(2, 280), end: ordOf(2, 286) });
    fireEvent.change(screen.getByLabelText('library.audio.rangeFrom'), { target: { value: '1' } });
    expect(pickSpan).toHaveBeenLastCalledWith(ordOf(1, 7), ordOf(2, 286));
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
