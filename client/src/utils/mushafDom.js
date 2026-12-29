// Finding words and verses on the drawn page. Every word carries its verse (data-verse-key) and its
// place in it (data-word-position); a verse's first word on a page is the button for all of it.
import { ordOfKey } from './verseIndex';

export const verseOf = (word) => word?.getAttribute('data-verse-key') ?? null;
export const positionOf = (word) => Number(word?.getAttribute('data-word-position'));

export const verseButton = (verseKey) => (verseKey
  ? document.querySelector(`.mushaf-word[role="button"][data-verse-key="${verseKey}"]`)
  : null);

export const wordsOfVerse = (root, verseKey) =>
  [...(root?.querySelectorAll(`.mushaf-word[data-verse-key="${verseKey}"]`) ?? [])];

// The word at a point of the window, through whatever covers it (the ink layer, while drawing).
export const wordAt = (x, y) => document.elementsFromPoint(x, y)
  .map((el) => el.closest?.('.mushaf-word[data-verse-key]'))
  .find(Boolean) ?? null;

// The verse an element belongs to, as its number in the whole Quran.
export const ordOfElement = (el) => ordOfKey(verseOf(el?.closest?.('[data-verse-key]')));

export const isInkLayer = (el) => !!el.closest?.('.mushaf-draw-svg, .mushaf-text-layer');

export const isModalUp = () => !!document.querySelector('[aria-modal="true"]');

export const isTyping = (el) =>
  ['INPUT', 'SELECT', 'TEXTAREA'].includes(el?.tagName) || !!el?.isContentEditable;
