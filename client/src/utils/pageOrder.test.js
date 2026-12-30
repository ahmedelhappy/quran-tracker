import { expect, it } from 'vitest';
import { buildPageOrder } from './pageOrder';

const line = (...words) => ({ type: 'ayah', words: words.map((w) => { const [verseKey, position] = w.split('/'); return { verseKey, position: Number(position) }; }) });

it('numbers the words in print order and gives each verse its stretch', () => {
  const order = buildPageOrder({ lines: [{ type: 'surah' }, line('2:1/4', '2:1/5', '2:2/1'), { type: 'basmala' }, line('2:2/2', '2:3/1')] });
  expect(order.total).toBe(5);
  expect(order.indexOf.get('2:2/2'.replace('/', ':'))).toBe(3);
  expect(order.verseRanges.get('2:1')).toEqual({ first: 0, last: 1 }); // it began on the page before
  expect(order.verseRanges.get('2:2')).toEqual({ first: 2, last: 3 });
});
