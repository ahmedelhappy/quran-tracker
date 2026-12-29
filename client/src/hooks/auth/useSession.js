import { useCallback, useRef, useState } from 'react';
import { adoptSessionToken, authAPI, getSessionToken, setSessionToken } from '../../services/api';
import { clearRecentPages } from '../../services/recentPages';
import { currentToken, refusalOf, syncLanguage } from '../../services/session';
import { clearUserScopedStorage } from '../../utils/safeStorage';
import { useSessionEvents } from './useSessionEvents';

const SIGNED_OUT = { user: null, loading: false, sessionError: null };

// Only the browser knows it is offline; no answer while it reports a connection (a timeout, a server
// that is down) is the server's side.
const whyUnchecked = (err) => (!err.response && navigator.onLine === false ? 'offline' : 'server');

// Who is signed in, and the ways that changes.
//   user           the account, null when nobody is signed in
//   loading        a stored token is being checked
//   sessionError   why a stored token could not be checked: null, 'offline' or 'server'
//
// `verify(token)` checks a token: at start-up the stored one; after another tab changed it, the new
// one. This tab keeps using the token it already has until the check succeeds, and only then takes on
// the new one; when it belongs to a different account the routes remount (AccountScope in App.jsx), so
// no screen goes on showing or saving the previous account's data (M-08).
//
// Only a 401 means the session is over. Anything else (no network, a 5xx from a redeploy, a cold start
// that times out) says nothing about the token, and dropping it there signed people out just for
// opening the app offline (M-03). Then the token is KEPT and sessionError says why the account could
// not be loaded: the routes show a retry screen instead of the login page.
export function useSession() {
  const [session, setSession] = useState(() => ({ ...SIGNED_OUT, loading: currentToken() != null }));
  // Only the newest check settles anything. One that was replaced used to end the wait too, with nobody
  // signed in yet: a deep link then went to the login page and, a moment later, on to the dashboard
  // instead of where it pointed.
  const checkRef = useRef(0);
  const settle = useCallback((next) => {
    checkRef.current += 1; // a check still in flight must not undo this
    setSession(next);
  }, []);
  const end = useCallback(() => {
    adoptSessionToken(null);
    settle(SIGNED_OUT);
  }, [settle]);

  const verify = useCallback(async (token) => {
    checkRef.current += 1;
    const check = checkRef.current;
    try {
      const { data: { data: user } } = await authAPI.getMe(token);
      if (check !== checkRef.current) return;
      adoptSessionToken(token);
      setSession({ ...SIGNED_OUT, user });
      syncLanguage(user);
    } catch (err) {
      if (check !== checkRef.current) return;
      if (err.response?.status === 401) { // the dead token is already out of storage (services/api.js)
        end();
        return;
      }
      console.error('Session check failed:', err.response?.status ?? err.code ?? err.message);
      setSession(({ user }) => ({ user, loading: false, sessionError: whyUnchecked(err) }));
    }
  }, [end]);
  // Whatever is stored now: another account's token, or none.
  const retrySession = useCallback(async () => {
    const token = currentToken();
    if (token) await verify(token);
    else end();
  }, [verify, end]);

  useSessionEvents({ sessionError: session.sessionError, verify, end, retrySession });

  // Clears what this browser kept about the person (their reading position and recent pages) and keeps
  // the device's settings (utils/safeStorage.js, L-06). Deleting the account ends with it too.
  const logout = () => {
    setSessionToken(null);
    clearUserScopedStorage();
    clearRecentPages(); // also the list this tab holds in memory
    settle(SIGNED_OUT);
  };

  // { success } or { success: false, message }.
  const enter = async (request, fallbackKey) => {
    try {
      const { token, ...user } = (await request()).data.data;
      setSessionToken(token);
      settle({ ...SIGNED_OUT, user });
      syncLanguage(user);
      return { success: true };
    } catch (err) {
      return { success: false, message: refusalOf(err, fallbackKey) };
    }
  };

  // The server revokes every token issued before the change, this tab's included, and answers with a
  // fresh one, which must replace the stored token at once or the very next request would sign this tab
  // out. Errors propagate: the caller shows the server's reason. `signedOut`: the change went through
  // but no fresh token came back (an older server build, a body rewritten on the way), so the stored one
  // is already dead, and signing out cleanly now beats bouncing to the login page on the next request.
  const changePassword = async (currentPassword, newPassword) => {
    const token = (await authAPI.changePassword({ currentPassword, newPassword })).data?.data?.token;
    if (token) {
      setSessionToken(token);
      return { signedOut: false };
    }
    console.error('Password changed but the response carried no token; signing out');
    logout();
    return { signedOut: true };
  };

  const updateUser = (changes) => setSession((prev) => ({ ...prev, user: { ...prev.user, ...changes } }));
  const refreshUser = async () => {
    const token = getSessionToken();
    try {
      const { data: { data: user } } = await authAPI.getMe();
      if (token === getSessionToken()) setSession((prev) => ({ ...prev, user })); // still this account's session
    } catch (err) {
      console.log('Refresh user error:', err);
    }
  };

  return {
    ...session,
    isAuthenticated: !!session.user,
    register: (name, email, password) => enter(() => authAPI.register({ name, email, password }), 'auth.registrationFailed'),
    login: (email, password) => enter(() => authAPI.login({ email, password }), 'common.error'),
    logout, changePassword, updateUser, refreshUser, retrySession,
  };
}
