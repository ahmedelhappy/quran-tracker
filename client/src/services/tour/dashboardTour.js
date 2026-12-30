import { startTour } from './startTour';

// The first look at the Dashboard: what today asks for, how to tick it off, and
// where the plan is changed. Four stops, a sentence each. A stop that is not on
// screen (no new pages for a Hafiz, say) is skipped.
export const startDashboardTour = ({ t, onDone } = {}) => startTour({
  t,
  onDone,
  steps: [
    { sel: '[data-tour="new-mem"]', title: t('tour.newMemTitle'), body: t('tour.newMemBody'), side: 'bottom', align: 'start' },
    { sel: '[data-tour="review"]', title: t('tour.reviewTitle'), body: t('tour.reviewBody'), side: 'bottom', align: 'start' },
    { sel: '[data-tour="streak"]', title: t('tour.streakTitle'), body: t('tour.streakBody'), side: 'bottom', align: 'end' },
    { sel: '[data-tour="settings"]', title: t('tour.settingsTitle'), body: t('tour.settingsBody'), side: 'bottom', align: 'end' },
  ],
});
