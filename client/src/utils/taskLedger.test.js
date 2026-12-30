import { describe, expect, it } from 'vitest';
import { begin, emptyLedger, end, taskState, tick, untick } from './taskLedger';

const half = (n) => ({ type: 'new', pageNumber: 50, segment: { fromVerseKey: `3:${n}` } });
const [first, second] = [half(1), half(5)];
const whole = { type: 'new', pageNumber: 51 };
const review = { type: 'review', pageNumber: 50 };

describe('the ledger of ticked tasks', () => {
  it('keeps the two halves of a page, and its review, apart', () => {
    const ledger = tick(emptyLedger, first);
    expect(taskState(ledger, first).done).toBe(true);
    expect(taskState(ledger, second).done).toBe(false);
    expect(taskState(ledger, review).done).toBe(false);
  });

  it('knows which tasks have a request out', () => {
    const ledger = begin(emptyLedger, whole);
    expect(taskState(ledger, whole)).toEqual({ done: false, busy: true, canUndo: true });
    expect(taskState(end(ledger, whole), whole).busy).toBe(false);
  });

  it('offers Undo only on the half that was done last, then on the one before', () => {
    let ledger = tick(tick(emptyLedger, first), second);
    expect(taskState(ledger, first).canUndo).toBe(false);
    expect(taskState(ledger, second).canUndo).toBe(true);
    ledger = untick(ledger, second);
    expect(taskState(ledger, first).canUndo).toBe(true);
    expect(taskState(ledger, second)).toEqual({ done: false, busy: false, canUndo: false });
  });

  it('offers none when the page was completed somewhere else', () => {
    const ledger = tick(tick(emptyLedger, first), second, { madeElsewhere: true });
    expect([first, second].map((task) => taskState(ledger, task).canUndo)).toEqual([false, false]);
    expect(taskState(ledger, second).done).toBe(true);
  });

  it('never holds back the Undo of a review', () => {
    const ledger = tick(tick(emptyLedger, review), whole);
    expect(taskState(ledger, review)).toEqual({ done: true, busy: false, canUndo: true });
  });
});
