import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authAPI } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Field from '../ui/Field';
import Switch from '../ui/Switch';
import { inputCls } from '../ui/styles';

const NAME_ID = 'settings-public-name';

// Being on the leaderboard, and the one name others see there. Saved here and now
// (a switch, and a button beside the field), apart from the page's Save bar.
export default function LeaderboardCard() {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const [name, setName] = useState(user?.displayName || '');
  const [optIn, setOptIn] = useState(!!user?.leaderboardOptIn);
  const [saving, setSaving] = useState(false);
  // A name the card — or the server — refuses is said under the field, which
  // takes focus (M-12). Any other failure (the network) is about no field: the
  // toast says it.
  const [nameError, setNameError] = useState(null); // message | null
  const refuseName = (message) => {
    flushSync(() => setNameError(message)); // rendered before the focus moves
    document.getElementById(NAME_ID)?.focus();
  };

  const persist = async (payload, rollback) => {
    setSaving(true);
    try {
      const res = await authAPI.updateProfile(payload);
      updateUser(res.data.data);
      showToast(t('settings.saved'), 'success');
    } catch (error) {
      const message = apiErrorMessage(error, t, 'settings.saveFailed');
      if (/^DISPLAY_NAME_/.test(error?.response?.data?.code ?? '')) refuseName(message);
      else showToast(message, 'error');
      if (rollback) rollback();
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (next) => {
    if (next && name.trim().length < 3) { refuseName(t('settings.community.nameRequired')); return; }
    setOptIn(next); // optimistic
    await persist(
      next ? { leaderboardOptIn: true, displayName: name.trim() } : { leaderboardOptIn: false },
      () => setOptIn(!next)
    );
  };

  const saveName = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length > 0 && trimmed.length < 3) { refuseName(t('settings.community.nameTooShort')); return; }
    await persist({ displayName: trimmed || null });
  };

  return (
    <Card title={t('nav.leaderboard')}>
      <Switch
        checked={optIn}
        onChange={toggle}
        disabled={saving}
        label={t('settings.community.optInLabel')}
        description={t('settings.community.optInHint')}
      />
      <form onSubmit={saveName} className="mt-5 max-w-sm">
        <Field id={NAME_ID} label={t('settings.community.publicName')} error={nameError} help={t('settings.community.publicNameHelp')}>
          <div className="flex gap-2">
            <input
              id={NAME_ID}
              type="text"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? `${NAME_ID}-error` : `${NAME_ID}-help`}
              value={name}
              onChange={(e) => { setName(e.target.value); setNameError(null); }}
              maxLength={30}
              className={`${inputCls} min-w-0`}
            />
            <Button type="submit" variant="secondary" className="h-11" disabled={saving || name.trim() === (user?.displayName || '')}>
              {t('settings.save')}
            </Button>
          </div>
        </Field>
      </form>
    </Card>
  );
}
