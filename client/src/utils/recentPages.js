import { TOTAL_PAGES } from '../data/quran';

// The rules of the list of recently read pages, which services/recentPages.js keeps. An entry is { pages, page, at }:
//
//   pages  what was on screen: one page, or the two of a spread (ONE entry)
//   page   the page the reader was on, which is where pressing the entry goes back to
//   at     when it was read (ms), for "2h ago"

export const RECENT_CAP = 12;

export const recentKeyOf = ({ pages }) => pages.join('-');

export const sharesPage = (a, b) => a.pages.some((page) => b.pages.includes(page));

const isPage = (n) => Number.isInteger(n) && n >= 1 && n <= TOTAL_PAGES;
const isOnScreen = (pages) => pages.length > 0 && pages.every(isPage) && (pages.length === 1 || pages[1] === pages[0] + 1);

const cleanEntry = (raw) => {
  const pages = Array.isArray(raw?.pages) ? raw.pages.slice(0, 2) : [];
  const at = Number(raw?.at);
  if (!isOnScreen(pages) || !Number.isFinite(at)) return [];
  return [{ pages, page: pages.includes(raw.page) ? raw.page : pages[0], at }];
};

// Whatever was in storage (a hand edit, another version), made safe: well-formed entries only, the newest first, at most
// the cap, and no two that share a page. Of those the newest stays: page 10 read alone, and then as the spread 10–11, is
// one entry.
export const cleanRecent = (raw) => {
  const entries = (Array.isArray(raw) ? raw : []).flatMap(cleanEntry).sort((a, b) => b.at - a.at);
  const kept = [];
  for (const entry of entries) {
    if (kept.length < RECENT_CAP && !kept.some((newer) => sharesPage(newer, entry))) kept.push(entry);
  }
  return kept;
};
