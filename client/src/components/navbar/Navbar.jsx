import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiMessageSquare, FiMoon, FiSun } from 'react-icons/fi';
import { Link, useLocation } from 'react-router-dom';
import { useAssistant } from '../../hooks/useAssistant';
import { useAuth } from '../../hooks/useAuth';
import { useIdleHide } from '../../hooks/useIdleHide';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useTheme } from '../../hooks/useTheme';
import { loginPathFor } from '../../utils/returnTo';
import LanguageToggle from '../LanguageToggle';
import Logo from '../Logo';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';
import AccountMenu from './AccountMenu';
import { PLACES } from './places';
import TabBar from './TabBar';

const HERE = 'text-brand-ink font-semibold after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand-ink';
const ELSEWHERE = 'text-ink-2 font-medium hover:text-ink';

// The dark / light switch of a visitor; signed in it is in the account menu, with "Auto". Until it is
// pressed the page follows the device, so it offers the opposite of what is showing.
function ThemeButton() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const isDeviceDark = useMediaQuery('(prefers-color-scheme: dark)');
  const isDark = theme === 'dark' || (theme === 'auto' && isDeviceDark);
  return (
    <IconButton
      icon={isDark ? FiSun : FiMoon}
      label={t(isDark ? 'tooltips.themeToLight' : 'tooltips.themeToDark')}
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
    />
  );
}

// For someone who is not signed in: no links into pages they cannot open, and a way in.
function VisitorRow({ sections }) {
  const { t } = useTranslation();
  const location = useLocation();
  return (
    <>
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
        {/* Wrappers, because a class on the button would argue with its own display: a narrow phone has room
            for the logo and the way in. */}
        <span className="contents max-[389px]:hidden"><ThemeButton /></span>
        <Button variant="secondary" size="sm" to={sections ? '/login' : loginPathFor(location)} data-testid="nav-login">
          {t('nav.login')}
        </Button>
        <span className="hidden sm:contents">
          <Button size="sm" to="/register" data-testid="nav-register">{t('nav.getStarted')}</Button>
        </span>
      </div>
    </>
  );
}

function AssistantButton() {
  const { t } = useTranslation();
  const { open, setOpen, buttonRef } = useAssistant();
  return (
    <IconButton
      ref={buttonRef}
      icon={FiMessageSquare}
      label={t('chatbot.title')}
      placement="bottom"
      aria-expanded={open}
      active={open}
      onClick={() => setOpen(!open)}
    />
  );
}

function MemberRow({ isMenuOpen, setIsMenuOpen }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { pathname } = useLocation();
  return (
    <>
      <div className="flex items-center gap-6 lg:gap-8">
        <Logo />
        <nav aria-label={t('nav.mainLabel')} className="hidden md:flex items-center gap-1">
          {PLACES.map(({ to, labelKey }) => (
            <Link
              key={to}
              to={to}
              aria-current={pathname === to ? 'page' : undefined}
              className={`relative h-16 px-3 inline-flex items-center text-sm transition-colors ${pathname === to ? HERE : ELSEWHERE}`}
            >
              {t(labelKey)}
            </Link>
          ))}
        </nav>
      </div>
      <div className="flex items-center gap-1.5">
        {user?.onboardingComplete && <AssistantButton />}
        <AccountMenu isOpen={isMenuOpen} setIsOpen={setIsMenuOpen} />
      </div>
    </>
  );
}

// The bar at the top of every page, and the tab bar at the bottom of a phone.
//
//   autoHide     the page hands the window over to its content: the bar slides out after a few idle seconds
//                and comes straight back when reached for. It never does while its own menu is open, which
//                would yank the menu away in the middle of its use.
//   holdOpen     keeps it there (a tour that walks along it)
//   scrollAway   it stays at the top of the page instead of the window: for the reader on a small screen,
//                where the text needs every line
//   sections     the links into a long public page (the landing page), on wide screens only
export default function Navbar({ autoHide = false, holdOpen = false, scrollAway = false, sections }) {
  const { user, loading } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const isHidden = useIdleHide({ enabled: autoHide, holdOpen: isMenuOpen || holdOpen });
  // With a token in hand the user arrives a moment later, and flashing "Log in" at someone who is signed in
  // would be worse than waiting for it.
  const isVisitor = !user && !loading;
  return (
    <>
      <header
        data-testid="navbar"
        data-signed-out={isVisitor || undefined}
        data-hidden={isHidden}
        className={`${scrollAway ? 'absolute' : 'fixed'} top-0 inset-x-0 z-50 bg-surface border-b border-line navbar-idle ${isHidden ? 'is-idle-hidden' : ''}`}
      >
        <div className="max-w-6xl mx-auto h-14 md:h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
          {isVisitor ? <VisitorRow sections={sections} /> : <MemberRow isMenuOpen={isMenuOpen} setIsMenuOpen={setIsMenuOpen} />}
        </div>
      </header>
      {/* Beside the header, which moves with a transform when it hides: that would take anything fixed inside
          it along. */}
      {!isVisitor && <TabBar />}
    </>
  );
}
