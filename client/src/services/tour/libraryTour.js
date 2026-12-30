import { startTour } from './startTour';

// The first look at the reader, four short stops: finding a page, what a verse can
// do, marking the page as known, and where the rest is (the recitation's bar on a
// computer, the Tools button on a phone). `lib-nav` is the pager in the side panel,
// or the phone bar's own page button.
export const startLibraryTour = ({ t, compact, onDone } = {}) => startTour({
  t,
  onDone,
  steps: [
    {
      sel: '[data-tour="lib-nav"]',
      title: t('libraryTour.navTitle'),
      body: t(compact ? 'libraryTour.navBodySmall' : 'libraryTour.navBody'),
      side: compact ? 'top' : 'bottom',
      align: 'start',
    },
    { sel: '.mushaf-word[role="button"]', title: t('libraryTour.verseTitle'), body: t('libraryTour.verseBody'), side: 'bottom', align: 'end' },
    { sel: '[data-tour="lib-mark"]', title: t('libraryTour.markTitle'), body: t('libraryTour.markBody'), side: 'top', align: 'start' },
    compact
      ? { sel: '[data-tour="lib-tools"]', title: t('libraryTour.toolsTitle'), body: t('libraryTour.toolsBody'), side: 'top', align: 'end' }
      : { sel: '[data-tour="lib-audio"]', title: t('libraryTour.audioTitle'), body: t('libraryTour.audioBody'), side: 'top', align: 'center' },
  ],
});
