import { describe, expect, it, vi } from 'vitest';
import { EditTimeline } from './editTimeline';

const step = (name) => ({ name });
const setUp = (...names) => {
  const onChange = vi.fn();
  const timeline = new EditTimeline(onChange);
  const steps = Object.fromEntries(names.map((name) => [name, step(name)]));
  names.forEach((name) => timeline.push(steps[name]));
  return { timeline, onChange, steps, next: (dir) => timeline.next(dir)?.name };
};

describe('EditTimeline', () => {
  it('goes back and forth through the steps in the order they were made', () => {
    const { timeline, steps, next, onChange } = setUp('a', 'b');
    timeline.took('undo', steps.b);
    expect([next('undo'), next('redo')]).toEqual(['a', 'b']);
    timeline.took('undo', steps.a);
    expect([next('undo'), next('redo')]).toEqual([undefined, 'a']);
    expect(onChange).toHaveBeenLastCalledWith({ undo: false, redo: true });
    timeline.took('redo', steps.a);
    expect([next('undo'), next('redo')]).toEqual(['a', 'b']);
  });

  it('ends every redo with a new change', () => {
    const { timeline, steps, next } = setUp('a', 'b');
    timeline.took('undo', steps.b);
    timeline.push(step('c'));
    expect([next('undo'), next('redo')]).toEqual(['c', undefined]);
  });

  it('takes a step out of the middle: something was drawn while its request was on its way', () => {
    const { timeline, steps, next } = setUp('a', 'drawn since');
    timeline.took('undo', steps.a);
    expect([next('undo'), next('redo')]).toEqual(['drawn since', 'a']);
  });

  it('drops steps that mean nothing any more, on both sides', () => {
    const { timeline, steps, next } = setUp('ink 1', 'mark', 'ink 2');
    timeline.took('undo', steps['ink 2']);
    timeline.drop(({ name }) => name.startsWith('ink'));
    expect([next('undo'), next('redo')]).toEqual(['mark', undefined]);
  });

  it('keeps the last fifty', () => {
    const { timeline, next } = setUp(...Array.from({ length: 60 }, (_, i) => `${i}`));
    let count = 0;
    while (timeline.next('undo')) { timeline.took('undo', timeline.next('undo')); count++; }
    expect([count, next('redo')]).toEqual([50, '10']);
  });
});
