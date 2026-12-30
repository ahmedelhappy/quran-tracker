import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ReciterPicker from './ReciterPicker';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'en' } }) }));

const onChange = vi.fn();
const open = (value = 'ar.husary') => {
  render(<ReciterPicker value={value} onChange={onChange} />);
  fireEvent.click(screen.getByTestId('reciter-picker'));
  return screen.getByRole('combobox');
};
const activeId = (box) => document.getElementById(box.getAttribute('aria-activedescendant'))?.dataset.reciter;

describe('ReciterPicker', () => {
  beforeEach(() => {
    localStorage.clear();
    onChange.mockClear();
    Element.prototype.scrollIntoView = vi.fn();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it('says the style too for a reciter recorded in more than one', () => {
    open();
    expect(screen.getByTestId('reciter-picker').textContent).toBe('Mahmoud Khalil Al-Husary · library.reciters.style.murattal');
  });

  it('opens on the reciter in use, with the focus in the search', () => {
    const box = open();
    expect(document.activeElement).toBe(box);
    expect(activeId(box)).toBe('ar.husary');
  });

  it('picks with the keyboard, remembers it, and gives the focus back', () => {
    const box = open();
    fireEvent.change(box, { target: { value: 'afasy' } });
    expect(activeId(box)).toBe('ar.alafasy');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('ar.alafasy');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId('reciter-picker'));
    fireEvent.click(screen.getByTestId('reciter-picker'));
    expect(screen.getAllByRole('option')[0].dataset.reciter).toBe('ar.alafasy');
  });

  it('goes to the first one found, also when the search is emptied again', () => {
    const box = open('ea.neana');
    fireEvent.change(box, { target: { value: 'x' } });
    fireEvent.change(box, { target: { value: '' } });
    expect(activeId(box)).toBe(screen.getAllByRole('option')[0].dataset.reciter);
  });

  it('closes on Escape and on a press elsewhere', () => {
    fireEvent.keyDown(open(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    fireEvent.click(screen.getByTestId('reciter-picker'));
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });
});
