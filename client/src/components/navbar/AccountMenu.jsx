import { useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FiLogOut, FiMonitor, FiMoon, FiSettings, FiSun } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLanguageSwitch } from '../../hooks/useLanguageSwitch';
import { useTheme } from '../../hooks/useTheme';
import Tooltip from '../Tooltip';
import Segmented from '../ui/Segmented';

const ITEM = 'w-full px-3 min-h-10 pointer-coarse:min-h-11 rounded-xl flex items-center gap-3 text-sm font-medium text-ink hover:bg-subtle transition-colors';

function LookAndLanguage() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage } = useLanguageSwitch();
  return (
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
  );
}

function Menu({ id, onClose }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const leave = () => {
    onClose();
    logout();
    navigate('/');
  };
  return (
    <div id={id} className="absolute end-0 top-full mt-2 z-40 w-72 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface border border-line shadow-float p-2">
      <div className="px-3 pt-2 pb-3">
        <p className="text-sm font-semibold text-ink truncate">{user?.name}</p>
        <p className="text-caption text-muted truncate">{user?.email}</p>
      </div>
      <Link to="/settings" onClick={onClose} className={ITEM}>
        <FiSettings className="w-4 h-4 text-muted" aria-hidden="true" /> {t('nav.settings')}
      </Link>
      <div className="my-2 border-t border-line" />
      <LookAndLanguage />
      <div className="my-2 border-t border-line" />
      <button type="button" onClick={leave} className={ITEM}>
        <FiLogOut className="w-4 h-4 text-muted rtl:rotate-180" aria-hidden="true" /> {t('nav.logout')}
      </button>
    </div>
  );
}

// Who is signed in, and what belongs to them rather than to a page: the settings, how the app looks, its
// language, leaving.
export default function AccountMenu({ isOpen, setIsOpen }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const menuId = useId();
  const buttonRef = useRef(null);
  const close = () => setIsOpen(false);

  // Escape folds it with the focus back on its button, and is spent here, so that it doesn't run a page's own
  // Escape as well (M-12). It also folds when Tab goes past its last item, the way a click elsewhere folds it.
  const onKeyDown = (e) => {
    if (e.key !== 'Escape' || !isOpen) return;
    e.preventDefault();
    e.stopPropagation();
    close();
    buttonRef.current.focus();
  };
  const onBlur = (e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close(); };

  return (
    <div className="relative" onKeyDown={onKeyDown} onBlur={onBlur}>
      <Tooltip label={t('tooltips.account')} placement="bottom" suppressed={isOpen}>
        <button
          ref={buttonRef}
          type="button"
          data-tour="settings"
          aria-expanded={isOpen}
          aria-controls={isOpen ? menuId : undefined}
          onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center justify-center w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full"
        >
          <span className="w-9 h-9 rounded-full bg-brand text-white inline-flex items-center justify-center text-sm font-semibold" aria-hidden="true">
            {user?.name?.[0]?.toUpperCase() ?? 'U'}
          </span>
        </button>
      </Tooltip>
      {isOpen && (
        <>
          <div className="fixed inset-0 z-30" onClick={close} />
          <Menu id={menuId} onClose={close} />
        </>
      )}
    </div>
  );
}
