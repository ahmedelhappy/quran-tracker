// The account behind the token this browser holds: what is around the session (hooks/auth/useSession.js)
// and has no state of its own.
import i18n, { switchLanguage } from '../i18n';
import { apiErrorMessage } from '../utils/apiError';
import { storage, TOKEN_KEY } from '../utils/safeStorage';
import { authAPI, getSessionToken } from './api';

// The token to check: what storage holds (this visit's start, or another tab's change), or, with
// storage blocked, the one this tab signed in with.
export const currentToken = () => storage.get(TOKEN_KEY) ?? getSessionToken();

// Brings the account's saved language and this device's together.
//
// A deliberate choice on this device ('langExplicit', hooks/useLanguageSwitch.js) always wins: if it
// has not reached the profile yet (made while logged out, so there was no account to save it to), it is
// pushed up now, instead of letting the account's stale or default value silently pull the interface
// back on every refresh. Without one (a fresh device) the account's language is taken on.
export const syncLanguage = (user) => {
  const chosenHere = storage.get('langExplicit') === '1' ? storage.get('lang') : null;
  if (chosenHere) {
    if (user.language !== chosenHere) authAPI.updateProfile({ language: chosenHere }).catch(() => {});
  } else if (user.language && user.language !== i18n.language) {
    switchLanguage(user.language); // remembers it on this device once its strings have loaded
  }
};

// Why a sign-in or a registration was refused, in the reader's language. The server's own messages are
// English, so none of them is shown: its error code is. The two 429s keep sentences of their own, the
// account's failed-login lock (LOGIN_LOCKED) and the per-device limit.
export const refusalOf = (err, fallbackKey) => {
  if (err.response?.status === 429) {
    return i18n.t(err.response.data?.code === 'LOGIN_LOCKED' ? 'auth.loginLocked' : 'auth.tooManyAttempts');
  }
  return apiErrorMessage(err, i18n.t.bind(i18n), fallbackKey);
};
