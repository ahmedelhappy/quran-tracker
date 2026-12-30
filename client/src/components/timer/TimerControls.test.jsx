import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TimerContext, useTimerState, useTimerStore } from '../../hooks/useTimer';
import { TimerStore } from '../../services/timer/timerStore';
import { timerStatus } from '../../utils/timerCore';
import TimerControls from './TimerControls';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
vi.mock('../../services/chime', () => ({ unlockChime: vi.fn() }));

const Countdown = () => {
  const { timer } = useTimerState();
  return <TimerControls mode="timer" countdown={timerStatus(timer.run, useTimerStore().getNow())} />;
};
const show = () => render(<TimerContext value={new TimerStore()}><Countdown /></TimerContext>);
const press = (label) => {
  const button = screen.getByRole('button', { name: label });
  button.focus();
  fireEvent.click(button);
};
const labels = () => screen.getAllByRole('button').map((button) => button.textContent);
const focused = () => document.activeElement.textContent;

describe('the buttons of the countdown', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('start, pause, go on and reset it', () => {
    show();
    expect(labels()).toEqual(['timer.start']);
    press('timer.start');
    expect(labels()).toEqual(['timer.pause', 'timer.reset']);
    press('timer.pause');
    expect(labels()).toEqual(['timer.resume', 'timer.reset']);
    press('timer.reset');
    expect(labels()).toEqual(['timer.start']);
  });

  it('keep the focus on the one pressed, whatever it turns into', () => {
    const run = { id: 'r1', plan: [{ kind: 'focus', ms: 60000 }], startedAt: Date.now() - 61000, announced: 1 };
    localStorage.setItem('timerState', JSON.stringify({ mode: 'timer', timer: { duration: 60000, run } }));
    show();
    expect(labels()).toEqual(['timer.dismiss', 'timer.restart']);
    press('timer.restart');
    expect(focused()).toBe('timer.reset');
    press('timer.pause');
    expect(focused()).toBe('timer.resume');
  });
});
