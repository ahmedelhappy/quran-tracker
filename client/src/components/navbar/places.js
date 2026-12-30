import { FiAward, FiBookOpen, FiHome, FiTrendingUp } from 'react-icons/fi';

// The four places of the app, for the bar at the top and the one at the bottom of a phone.
export const PLACES = [
  { to: '/dashboard', labelKey: 'nav.dashboard', icon: FiHome },
  { to: '/library', labelKey: 'nav.library', icon: FiBookOpen },
  { to: '/progress', labelKey: 'nav.progress', icon: FiTrendingUp },
  { to: '/leaderboard', labelKey: 'nav.leaderboard', icon: FiAward },
];
