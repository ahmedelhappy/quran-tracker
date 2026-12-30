import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ConfirmModal from './ConfirmModal';
import Modal from './ui/Modal';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));

const QUESTION = { title: 'Remove it?', confirmText: 'Remove', onConfirm: () => {}, onClose: () => {} };

// The reader on a phone: the question is the page's, and it is asked from a sheet over that page.
function Page({ isAsking, ...question }) {
  return (
    <main>
      <Modal open onClose={question.onCloseSheet} title="Go to"><button>Remove Friday</button></Modal>
      <ConfirmModal {...QUESTION} {...question} isOpen={isAsking} />
    </main>
  );
}

describe('ConfirmModal over a sheet', () => {
  afterEach(cleanup);

  it('can be answered: it is not asleep with the page under the sheet', () => {
    const onConfirm = vi.fn();
    const { rerender } = render(<Page isAsking={false} />);
    rerender(<Page isAsking onConfirm={onConfirm} />);
    const question = screen.getByRole('alertdialog', { name: 'Remove it?' });
    expect(question.closest('[inert]')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'common.cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('puts the sheet to sleep, and Escape closes the question only', () => {
    const [onClose, onCloseSheet] = [vi.fn(), vi.fn()];
    const { rerender } = render(<Page isAsking={false} onClose={onClose} onCloseSheet={onCloseSheet} />);
    screen.getByRole('button', { name: 'Remove Friday' }).focus();
    rerender(<Page isAsking onClose={onClose} onCloseSheet={onCloseSheet} />);
    expect(document.querySelector('[role="dialog"]').closest('[inert]')).not.toBeNull();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCloseSheet).not.toHaveBeenCalled();

    rerender(<Page isAsking={false} onClose={onClose} onCloseSheet={onCloseSheet} />);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Remove Friday' }));
  });
});
