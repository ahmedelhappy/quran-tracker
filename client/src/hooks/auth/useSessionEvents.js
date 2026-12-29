import { useEffect } from 'react';
import { getSessionToken } from '../../services/api';
import { currentToken } from '../../services/session';
import { storage, TOKEN_KEY } from '../../utils/safeStorage';

// When the session is checked by itself (`verify`, `end` and `retrySession`: useSession.js).
export function useSessionEvents({ sessionError, verify, end, retrySession }) {
  // The app opened with a token.
  useEffect(() => {
    const token = currentToken();
    if (token) verify(token);
  }, [verify]);

  // Another tab signed out, signed in, or got a fresh token. Signing out follows at once; a new token
  // is checked before this tab takes it on.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== TOKEN_KEY && e.key !== null) return; // null: storage cleared
      if (e.storageArea && e.storageArea !== storage.area()) return;
      const stored = storage.get(TOKEN_KEY);
      if (stored === getSessionToken()) return;
      if (stored) verify(stored);
      else end();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [verify, end]);

  // A check that failed is tried again when the browser says the connection is back, and when the tab is
  // shown again. 'online' never fires for a server-side failure, and when the failed check was of a
  // token another tab stored (a sign-in as someone else), this tab is still signed in as before, so no
  // retry screen shows: without a retry on return it sat on the old account indefinitely while storage
  // held the new one.
  useEffect(() => {
    if (!sessionError) return undefined;
    const onOnline = () => { retrySession(); };
    const onShow = () => { if (document.visibilityState === 'visible') retrySession(); };
    window.addEventListener('online', onOnline);
    window.addEventListener('focus', onShow);
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('focus', onShow);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [sessionError, retrySession]);
}
