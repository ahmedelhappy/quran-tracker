import { storage } from './safeStorage';

// How wide the tafsir panel is where it is a column of the page (from lg up), in px, remembered across
// visits.
export const NARROWEST = 300;
export const WIDEST = 720;
export const USUAL = 400;
const MOST_OF_WINDOW = 0.55; // so that it can never squeeze the page out

export const savedWidth = () => {
  const saved = Number(storage.get('tafsirPanelWidth'));
  return saved >= NARROWEST && saved <= WIDEST ? saved : USUAL;
};

export const clampWidth = (px) =>
  Math.round(Math.min(Math.max(px, NARROWEST), WIDEST, window.innerWidth * MOST_OF_WINDOW));
