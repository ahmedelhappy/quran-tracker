import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import TodoRows from './TodoRows';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key, { text } = {}) => (text ? `${key} ${text}` : key), i18n: { language: 'en' } }),
}));

const items = ['one', 'two', 'three'].map((text) => ({ _id: text, key: text, text, done: false }));
const actions = { toggle: vi.fn(), remove: vi.fn(), rename: vi.fn(), move: vi.fn() };
const onMoved = vi.fn();
const show = () => render(<TodoRows items={items} actions={actions} hintId="hint" onMoved={onMoved} focusField={() => null} />);
const row = (text) => within(screen.getByText(text).closest('li'));
const edit = (text) => {
  fireEvent.doubleClick(screen.getByText(text));
  return screen.getByLabelText('todo.editField');
};

describe('the to-do rows', () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); });

  it('move with the arrows on the grip, and not past the ends', () => {
    show();
    fireEvent.keyDown(row('two').getByLabelText('todo.moveLabel two'), { key: 'ArrowUp' });
    expect(actions.move).toHaveBeenCalledWith(1, 0);
    expect(onMoved).toHaveBeenCalledWith(1);
    fireEvent.keyDown(row('three').getByLabelText('todo.moveLabel three'), { key: 'ArrowDown' });
    expect(actions.move).toHaveBeenCalledTimes(1);
  });

  it('move with Alt and an arrow from anywhere in the row', () => {
    show();
    const box = row('one').getByRole('checkbox');
    fireEvent.keyDown(box, { key: 'ArrowDown' });
    expect(actions.move).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'ArrowDown', altKey: true });
    expect(actions.move).toHaveBeenCalledWith(0, 1);
  });

  it('stay where they are when Alt and an arrow are pressed in the text being edited', () => {
    show();
    fireEvent.keyDown(edit('two'), { key: 'ArrowUp', altKey: true });
    expect(actions.move).not.toHaveBeenCalled();
  });

  it('save an edit with Enter once, trimmed, and only when it changed', () => {
    show();
    const field = edit('two');
    fireEvent.change(field, { target: { value: '  deux ' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(actions.rename).toHaveBeenCalledTimes(1);
    expect(actions.rename).toHaveBeenCalledWith(items[1], 'deux');
    fireEvent.keyDown(edit('one'), { key: 'Enter' });
    expect(actions.rename).toHaveBeenCalledTimes(1);
  });

  it('drop an edit on Escape', () => {
    show();
    const field = edit('two');
    fireEvent.change(field, { target: { value: 'deux' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(actions.rename).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('todo.editField')).toBeNull();
  });
});
