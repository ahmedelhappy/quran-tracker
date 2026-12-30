import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { authAPI } from '../services/api';
import { apiErrorMessage } from '../utils/apiError';
import { useAuth } from './useAuth';
import { useFormError } from './useFormError';
import { useToast } from './useToast';

const MIN_LENGTH = 3;

// Choosing the name others see on the leaderboard (components/leaderboard/PublicNameField.jsx). It
// starts empty, or as the public name chosen before: the account's real name is never offered.
//
// A name this page or the server refuses is said under the field. Any other failure (the network) is
// about no field: a toast says it.
//   save(changes, { failed, onSaved, onFailed })   writes them to the profile
export function usePublicName(fieldId) {
  const { t } = useTranslation();
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const saved = user?.displayName || '';
  const [name, setName] = useState(saved);
  const { fail, clear, messageOf } = useFormError();
  const [isSaving, setIsSaving] = useState(false);
  const trimmed = name.trim();

  const refuse = (message) => fail(fieldId, message);

  const save = async (changes, { failed, onSaved, onFailed }) => {
    setIsSaving(true);
    try {
      const res = await authAPI.updateProfile(changes);
      updateUser(res.data.data);
      onSaved();
    } catch (err) {
      const message = apiErrorMessage(err, t, failed);
      if (/^DISPLAY_NAME_/.test(err?.response?.data?.code ?? '')) refuse(message);
      else showToast(message, 'error');
      onFailed?.();
    } finally {
      setIsSaving(false);
    }
  };

  return {
    fieldId, name, trimmed, refuse, save, isSaving,
    error: messageOf(fieldId),
    isTooShort: trimmed.length < MIN_LENGTH,
    isChanged: trimmed !== saved,
    change: (text) => { setName(text); clear(); },
  };
}
