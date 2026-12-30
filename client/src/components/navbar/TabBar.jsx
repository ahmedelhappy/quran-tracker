import { useLayoutEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import { PLACES } from './places';

// The places of the app along the bottom of a phone, where a thumb is. It says how tall it is through
// --tabbar (index.css), so that whatever else sits at the bottom of the window, or ends the page, can keep
// clear of it.
export default function TabBar() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.tabbar = '';
    return () => { delete root.dataset.tabbar; };
  }, []);
  return (
    <nav
      data-testid="tabbar"
      aria-label={t('nav.mainLabel')}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="grid grid-cols-4 h-14">
        {PLACES.map(({ to, labelKey, icon }) => {
          const Icon = icon;
          const isHere = pathname === to;
          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={isHere ? 'page' : undefined}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-tab transition-colors ${isHere ? 'text-brand-ink font-semibold' : 'text-ink-2 font-medium'}`}
              >
                <span className={`inline-flex items-center justify-center w-12 h-6 rounded-full transition-colors ${isHere ? 'bg-brand-soft' : ''}`}>
                  <Icon className="w-4.5 h-4.5" aria-hidden="true" />
                </span>
                {t(labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
