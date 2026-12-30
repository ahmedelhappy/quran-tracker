import { useState, useEffect } from 'react';
import { ThemeContext } from '../hooks/useTheme';
import { storage } from '../utils/safeStorage';

const SYSTEM_DARK = '(prefers-color-scheme: dark)';
// The phone's browser bar takes the colour of the app's own header (--color-surface).
const BAR_COLOR = { light: '#ffffff', dark: '#19211d' };

const paint = (dark) => {
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? BAR_COLOR.dark : BAR_COLOR.light);
};

// 'light', 'dark' or 'auto' (the device's own setting). Until someone chooses, it
// is 'auto'. public/theme.js applies the same rule before the first paint.
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(() => storage.get('theme') || 'auto');

  useEffect(() => {
    if (theme !== 'auto') { paint(theme === 'dark'); return undefined; }
    const mq = window.matchMedia?.(SYSTEM_DARK);
    paint(!!mq?.matches);
    const onChange = (e) => paint(e.matches);
    mq?.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
  }, [theme]);

  const setTheme = (next) => {
    setThemeState(next);
    storage.set('theme', next);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
