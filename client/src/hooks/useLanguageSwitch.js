import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from './useAuth';
import { authAPI } from '../services/api';
import { storage } from '../utils/safeStorage';
import { switchLanguage } from '../i18n';

// The app's one way to change its language. switchLanguage (i18n.js) fetches the
// language's strings first and switches only once they are here, remembering the
// choice (localStorage 'lang'); App.jsx's language effect updates
// document.documentElement.lang/dir. When the strings could not be fetched the
// screen stays as it was, nothing is saved and a toast says so. A signed-in
// reader also gets the choice saved on their profile.
//
// The 'langExplicit' flag marks this as a deliberate choice (as opposed to the
// language i18next merely fell back to) — AuthContext reads it to decide which
// direction to sync in on the next login/refresh: a choice made before the
// profile could be updated (while signed out, say) is pushed UP to the account
// rather than a stale saved value pulling it back.
export function useLanguageSwitch() {
  const { i18n } = useTranslation();
  const { user } = useAuth();
  const language = i18n.language === 'ar' ? 'ar' : 'en';

  const setLanguage = useCallback(async (next) => {
    if (next === language || !(await switchLanguage(next))) return;
    storage.set('langExplicit', '1');
    if (user) authAPI.updateProfile({ language: next }).catch(() => {});
  }, [language, user]);

  return { language, setLanguage };
}
