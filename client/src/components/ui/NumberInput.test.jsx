import { describe, it, expect, vi, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import NumberInput from './NumberInput';
import WholeNumber from './WholeNumber';

const lang = { language: 'en' };
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: lang }) }));

const box = () => screen.getByRole('textbox');
const type = (value) => fireEvent.change(box(), { target: { value } });

describe('NumberInput', () => {
  afterEach(() => { cleanup(); lang.language = 'en'; });

  function Page({ onChange }) {
    const [value, setValue] = useState('50');
    return <NumberInput value={value} onChange={(v) => { onChange(v); setValue(v); }} aria-label="page" />;
  }

  it('shows the reader\'s digits and hands back Western ones', () => {
    lang.language = 'ar';
    const onChange = vi.fn();
    render(<Page onChange={onChange} />);
    expect(box().value).toBe('٥٠');
    type('٥٠٣');
    expect(onChange).toHaveBeenLastCalledWith('503');
    expect(box().value).toBe('٥٠٣');
    type('12'); // an English keyboard on an Arabic screen
    expect(onChange).toHaveBeenLastCalledWith('12');
    expect(box().value).toBe('١٢');
  });

  it('takes Arabic digits on an English screen, and drops what is not a digit', () => {
    const onChange = vi.fn();
    render(<Page onChange={onChange} />);
    type('٦٠٤');
    expect(box().value).toBe('604');
    type('6a0-4');
    expect(onChange).toHaveBeenLastCalledWith('604');
    type('');
    expect(onChange).toHaveBeenLastCalledWith('');
  });
});

describe('WholeNumber', () => {
  afterEach(() => { cleanup(); lang.language = 'en'; });

  function Count({ onChange }) {
    const [value, setValue] = useState(20);
    return <WholeNumber value={value} min={1} max={40} onChange={(n) => { onChange(n); setValue(n); }} aria-label="count" />;
  }

  it('saves a number in range, says so when it is not, and never saves that one', () => {
    const onChange = vi.fn();
    render(<Count onChange={onChange} />);
    type('30');
    expect(onChange).toHaveBeenLastCalledWith(30);
    type('300');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(box().getAttribute('aria-invalid')).toBe('true');
    fireEvent.blur(box());
    expect(box().value).toBe('30');
    expect(box().hasAttribute('aria-invalid')).toBe(false);
  });

  it('can be emptied on the way to another number', () => {
    const onChange = vi.fn();
    render(<Count onChange={onChange} />);
    type('');
    expect(box().value).toBe('');
    expect(box().hasAttribute('aria-invalid')).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    type('7');
    expect(onChange).toHaveBeenLastCalledWith(7);
  });
});
