import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authAPI } from '../../services/api';
import Card from '../ui/Card';
import Field from '../ui/Field';
import { inputCls } from '../ui/styles';
import DangerZone from './DangerZone';
import LeaderboardCard from './LeaderboardCard';
import PasswordCard from './PasswordCard';
import SaveBar from './SaveBar';

// The Profile tab: the name and email, the public name, the password, and what cannot be undone.
export default function ProfileSettings({ onProgressReset }) {
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const [draft, setDraft] = useState(null); // the name being typed; null: the account's
  const [isSaving, setIsSaving] = useState(false);
  const saved = user?.name ?? '';
  const name = (draft ?? saved).trim();
  const isChanged = name !== '' && name !== saved;

  const save = async () => {
    setIsSaving(true);
    try {
      await authAPI.updateProfile({ name });
      updateUser({ name });
      setDraft(null);
      showToast(t('settings.saved'), 'success');
    } catch {
      showToast(t('settings.saveFailed'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={(e) => { e.preventDefault(); if (isChanged) save(); }} className="space-y-4 max-w-sm">
          <Field id="settings-name" label={t('auth.name')}>
            <input id="settings-name" type="text" autoComplete="name" value={draft ?? saved} onChange={(e) => setDraft(e.target.value)} className={inputCls} />
          </Field>
          <Field id="settings-email" label={t('auth.email')} help={t('settings.emailHint')}>
            <input id="settings-email" type="email" value={user?.email ?? ''} readOnly aria-describedby="settings-email-help" className={inputCls} />
          </Field>
        </form>
      </Card>
      <LeaderboardCard />
      <PasswordCard />
      <DangerZone onProgressReset={onProgressReset} />
      <SaveBar show={isChanged} saving={isSaving} onSave={save} onDiscard={() => setDraft(null)} />
    </div>
  );
}
