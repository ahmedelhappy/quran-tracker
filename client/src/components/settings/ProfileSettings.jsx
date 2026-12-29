import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authAPI, progressAPI } from '../../services/api';
import ConfirmModal from '../ConfirmModal';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Field from '../ui/Field';
import { inputCls } from '../ui/styles';
import LeaderboardCard from './LeaderboardCard';
import PasswordCard from './PasswordCard';
import SaveBar from './SaveBar';

// One thing that cannot be taken back: what it does, in words that stay visible,
// and the button that asks first.
const DangerRow = ({ title, text, action, onClick }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
    <div>
      <p className="text-[15px] font-medium text-ink">{title}</p>
      <p className="text-sm text-muted">{text}</p>
    </div>
    <Button variant="dangerOutline" size="sm" className="self-start sm:self-auto shrink-0" onClick={onClick}>{action}</Button>
  </div>
);

export default function ProfileSettings({ onProgressReset }) {
  const { user, updateUser, refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(null); // null | 'reset' | 'delete'
  useEffect(() => { setName(user?.name ?? ''); }, [user?.name]);
  const clean = name.trim();
  const dirty = clean !== '' && clean !== (user?.name ?? '');

  const save = async () => {
    setSaving(true);
    try {
      await authAPI.updateProfile({ name: clean });
      updateUser({ name: clean });
      showToast(t('settings.saved'), 'success');
    } catch {
      showToast(t('settings.saveFailed'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const resetProgress = async () => {
    try {
      await progressAPI.resetProgress();
      // What the page holds is now gone on the server: reload it, or the editor
      // would open on the pages that were just deleted.
      onProgressReset();
      await refreshUser();
      showToast(t('settings.progressReset'), 'success');
    } catch {
      showToast(t('settings.progressResetFailed'), 'error');
    }
  };

  const deleteAccount = async () => {
    try {
      await authAPI.deleteAccount();
      logout();
      navigate('/');
      showToast(t('settings.accountDeleted'), 'success');
    } catch {
      showToast(t('settings.deleteFailed'), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={(e) => { e.preventDefault(); if (dirty) save(); }} className="space-y-4 max-w-sm">
          <Field id="settings-name" label={t('auth.name')}>
            <input id="settings-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
          </Field>
          <Field id="settings-email" label={t('auth.email')} help={t('settings.emailHint')}>
            <input id="settings-email" type="email" value={user?.email ?? ''} readOnly aria-describedby="settings-email-help" className={inputCls} />
          </Field>
        </form>
      </Card>
      <LeaderboardCard />
      <PasswordCard />
      <Card title={t('settings.danger')}>
        <div className="divide-y divide-line">
          <DangerRow title={t('settings.resetProgress')} text={t('settings.resetProgressDesc')} action={t('settings.reset')} onClick={() => setAsking('reset')} />
          <DangerRow title={t('settings.deleteAccount')} text={t('settings.deleteAccountDesc')} action={t('settings.delete')} onClick={() => setAsking('delete')} />
        </div>
      </Card>

      <SaveBar show={dirty} saving={saving} onSave={save} onDiscard={() => setName(user?.name ?? '')} />

      <ConfirmModal
        isOpen={asking === 'reset'}
        onClose={() => setAsking(null)}
        onConfirm={resetProgress}
        title={t('settings.resetTitle')}
        message={t('settings.resetMessage')}
        confirmText={t('settings.resetConfirm')}
        isDanger
      />
      <ConfirmModal
        isOpen={asking === 'delete'}
        onClose={() => setAsking(null)}
        onConfirm={deleteAccount}
        title={t('settings.deleteTitle')}
        message={t('settings.deleteMessage')}
        confirmText={t('settings.deleteConfirm')}
        isDanger
      />
    </div>
  );
}
