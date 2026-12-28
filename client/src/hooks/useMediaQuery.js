import { useCallback, useSyncExternalStore } from 'react';

// Whether a CSS media query matches right now, kept up to date: for the few
// things a class cannot switch, such as whether a panel is a dialog over the
// page or a box beside it. False where there is no matchMedia (tests).
export function useMediaQuery(query) {
  const subscribe = useCallback((onChange) => {
    const mq = window.matchMedia?.(query);
    if (!mq?.addEventListener) return () => {};
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return useSyncExternalStore(subscribe, () => !!window.matchMedia?.(query)?.matches, () => false);
}

// Tailwind's own breakpoints, upside down: "narrower than sm / md / lg".
export const BELOW_SM = '(max-width: 639px)';
export const BELOW_MD = '(max-width: 767px)';
export const BELOW_LG = '(max-width: 1023px)';
