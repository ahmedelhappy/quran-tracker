import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FiSettings, FiMoon, FiSun, FiMonitor, FiLogOut, FiHome, FiTrendingUp, FiBookOpen, FiAward, FiMessageSquare } from 'react-icons/fi';
import { useIdleHide } from '../hooks/useIdleHide';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useAssistant } from '../hooks/useAssistant';
import { useLanguageSwitch } from '../hooks/useLanguageSwitch';
import { useMediaQuery } from '../hooks/useMediaQuery';
import Logo from './Logo';
import LanguageToggle from './LanguageToggle';
import Tooltip from './Tooltip';
import Button from './ui/Button';
import IconButton from './ui/IconButton';
import Segmented from './ui/Segmented';
import { loginPathFor } from '../utils/returnTo';

const NAV_LINKS = [
  { to: '/dashboard', labelKey: 'nav.dashboard', icon: FiHome },
  { to: '/library',   labelKey: 'nav.library',   icon: FiBookOpen },
  { to: '/progress',  labelKey: 'nav.progress',  icon: FiTrendingUp },
  { to: '/leaderboard', labelKey: 'nav.leaderboard', icon: FiAward },
];

const barCls = 'top-0 inset-x-0 z-50 bg-surface border-b border-line navbar-idle';
const rowCls = 'max-w-6xl mx-auto h-14 md:h-16 px-4 sm:px-6 flex items-center justify-between gap-3';

// The dark / light switch of a signed-out reader; signed in it is in the
// account menu, with "Auto". Until they press it the page follows their device,
// so it offers the opposite of what is showing.
const ThemeButton = () => {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)');
  const isDark = theme === 'dark' || (theme === 'auto' && systemDark);
  return (
    <IconButton
      icon={isDark ? FiSun : FiMoon}
      label={isDark ? t('tooltips.themeToLight') : t('tooltips.themeToDark')}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    />
  );
};

// The four places of the app, along the bottom of a phone where a thumb is.
// It says how tall it is through --tabbar (index.css), so whatever else sits at
// the bottom of the window, or ends the page, can keep clear of it.
const TabBar = ({ isActive }) => {
  const { t } = useTranslation();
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
        {NAV_LINKS.map(({ to, labelKey, icon }) => {
          const Icon = icon;
          const on = isActive(to);
          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={on ? 'page' : undefined}
                className={`h-full flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${on ? 'text-brand-ink font-semibold' : 'text-ink-2 font-medium'}`}
              >
                <span className={`inline-flex items-center justify-center w-12 h-6 rounded-full transition-colors ${on ? 'bg-brand-soft' : ''}`}>
                  <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                </span>
                {t(labelKey)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

// Who is signed in, and the things that belong to them rather than to a page:
// settings, how the app looks, its language, leaving.
const AccountMenu = ({ open, setOpen }) => {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage } = useLanguageSwitch();
  const navigate = useNavigate();
  const menuId = useId();
  const buttonRef = useRef(null);

  // Escape folds the menu and puts focus back on its button (M-12); the key is
  // spent here, so it doesn't also run a page's own Escape ladder. The menu also
  // folds when keyboard focus leaves it (Tab past its last item), the way a
  // click outside folds it.
  const onKeyDown = (e) => {
    if (e.key !== 'Escape' || !open) return;
    e.preventDefault();
    e.stopPropagation();
    setOpen(false);
    buttonRef.current?.focus();
  };
  const onBlur = (e) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  };

  const rowItem = 'w-full px-3 min-h-10 pointer-coarse:min-h-11 rounded-xl flex items-center gap-3 text-sm font-medium text-ink hover:bg-subtle transition-colors';

  return (
    <div className="relative" onKeyDown={onKeyDown} onBlur={onBlur}>
      <Tooltip label={t('tooltips.account')} placement="bottom" suppressed={open}>
        <button
          ref={buttonRef}
          type="button"
          data-tour="settings"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          onClick={() => setOpen(!open)}
          className="inline-flex items-center justify-center w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full"
        >
          <span className="w-9 h-9 rounded-full bg-brand text-white inline-flex items-center justify-center text-sm font-semibold" aria-hidden="true">
            {user?.name?.[0]?.toUpperCase() ?? 'U'}
          </span>
        </button>
      </Tooltip>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            id={menuId}
            className="absolute end-0 top-full mt-2 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface border border-line shadow-float p-2"
          >
            <div className="px-3 pt-2 pb-3">
              <p className="text-sm font-semibold text-ink truncate">{user?.name}</p>
              <p className="text-[13px] text-muted truncate">{user?.email}</p>
            </div>
            <Link to="/settings" onClick={() => setOpen(false)} className={rowItem}>
              <FiSettings className="w-4 h-4 text-muted" aria-hidden="true" /> {t('nav.settings')}
            </Link>
            <div className="my-2 border-t border-line" />
            <div className="px-1 pb-1 space-y-2">
              <Segmented
                full
                size="sm"
                label={t('settings.theme')}
                value={theme}
                onChange={setTheme}
                options={[
                  { value: 'light', label: t('settings.lightTheme'), icon: FiSun },
                  { value: 'dark', label: t('settings.darkTheme'), icon: FiMoon },
                  { value: 'auto', label: t('settings.autoTheme'), icon: FiMonitor },
                ]}
              />
              <Segmented
                full
                size="sm"
                label={t('settings.language')}
                value={language}
                onChange={setLanguage}
                options={[
                  { value: 'en', label: <span lang="en">English</span> },
                  { value: 'ar', label: <span lang="ar">العربية</span> },
                ]}
              />
            </div>
            <div className="my-2 border-t border-line" />
            <button
              type="button"
              onClick={() => { setOpen(false); logout(); navigate('/'); }}
              className={rowItem}
            >
              <FiLogOut className="w-4 h-4 text-muted rtl:rotate-180" aria-hidden="true" /> {t('nav.logout')}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

// The bar at the top of every page, and the tab bar at the bottom of a phone.
//
// `autoHide` lets a page hand the window over to its content: the bar fades out
// after a few idle seconds and comes straight back when reached for. Off by
// default, so every other page keeps a bar that never moves. `holdOpen` lets a
// page pin it open (a tour walking the navbar, say). `scrollAway` leaves it at the
// top of the page instead of the window, for the reader on a small screen, where the
// text needs every line. `sections` are the links into a long public page (the
// landing page), shown on wide screens only.
const Navbar = ({ autoHide = false, holdOpen = false, scrollAway = false, sections }) => {
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();
  const location = useLocation();
  const { open: assistantOpen, setOpen: setAssistantOpen, buttonRef: assistantButtonRef } = useAssistant();
  const [menuOpen, setMenuOpen] = useState(false);

  // It never hides while its own menu is open, which would yank the menu away
  // mid-use.
  const idleHidden = useIdleHide({ enabled: autoHide, holdOpen: menuOpen || holdOpen });
  const isActive = (to) => location.pathname === to;

  // A visitor on a public page (the landing page, About, the Library) gets no
  // links into pages they cannot open, and a way in. `loading` matters: with a
  // token in hand the user arrives a moment later, and flashing "Log in" at
  // someone who is signed in would be worse than waiting for it.
  if (!user && !authLoading) {
    return (
      <header
        data-testid="navbar"
        data-signed-out="true"
        data-hidden={idleHidden ? 'true' : 'false'}
        className={`${scrollAway ? 'absolute' : 'fixed'} ${barCls} ${idleHidden ? 'is-idle-hidden' : ''}`}
      >
        <div className={rowCls}>
          <Logo textClassName="max-[359px]:sr-only" />
          {sections && (
            <nav aria-label={t('nav.mainLabel')} className="hidden md:flex items-center">
              {sections.map(({ href, label }) => (
                <a key={href} href={href} className="h-9 px-2 lg:px-3 inline-flex items-center rounded-xl text-sm font-medium whitespace-nowrap text-ink-2 hover:text-ink hover:bg-subtle transition-colors">
                  {label}
                </a>
              ))}
            </nav>
          )}
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageToggle />
            {/* Wrappers, because a class on the button would argue with its own
                display: a narrow phone has room for the logo and the way in. */}
            <span className="contents max-[389px]:hidden"><ThemeButton /></span>
            <Button variant="secondary" size="sm" to={sections ? '/login' : loginPathFor(location)} data-testid="nav-login">
              {t('nav.login')}
            </Button>
            <span className="hidden sm:contents">
              <Button size="sm" to="/register" data-testid="nav-register">{t('nav.getStarted')}</Button>
            </span>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      <header
        data-testid="navbar"
        data-hidden={idleHidden ? 'true' : 'false'}
        className={`${scrollAway ? 'absolute' : 'fixed'} ${barCls} ${idleHidden ? 'is-idle-hidden' : ''}`}
      >
        <div className={rowCls}>
          <div className="flex items-center gap-6 lg:gap-8">
            <Logo />
            <nav aria-label={t('nav.mainLabel')} className="hidden md:flex items-center gap-1">
              {NAV_LINKS.map(({ to, labelKey }) => {
                const on = isActive(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    aria-current={on ? 'page' : undefined}
                    className={`relative h-16 px-3 inline-flex items-center text-sm transition-colors ${
                      on
                        ? 'text-brand-ink font-semibold after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand-ink'
                        : 'text-ink-2 font-medium hover:text-ink'
                    }`}
                  >
                    {t(labelKey)}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-1.5">
            {user?.onboardingComplete && (
              <IconButton
                ref={assistantButtonRef}
                icon={FiMessageSquare}
                label={t('chatbot.title')}
                placement="bottom"
                aria-expanded={assistantOpen}
                active={assistantOpen}
                onClick={() => setAssistantOpen(!assistantOpen)}
              />
            )}
            <AccountMenu open={menuOpen} setOpen={setMenuOpen} />
          </div>
        </div>
      </header>
      {/* Outside the header: the header moves with a transform when it hides,
          which would take anything fixed inside it along. */}
      <TabBar isActive={isActive} />
    </>
  );
};

export default Navbar;
