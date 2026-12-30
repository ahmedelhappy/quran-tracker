import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { authAPI, progressAPI } from '../../services/api';
import ConfirmModal from '../ConfirmModal';
import Button from '../ui/Button';
import Card from '../ui/Card';

// One thing that cannot be taken back: what it does, in words that stay visible, and the button that
// asks first.
function DangerRow({ title, text, action, confirm, onConfirm }) {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
      <div>
        <p className="text-ui font-medium text-ink">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
      <Button variant="dangerOutline" size="sm" className="self-start sm:self-auto shrink-0" onClick={() => setIsAsking(true)}>{action}</Button>
      <ConfirmModal isOpen={isAsking} onClose={() => setIsAsking(false)} onConfirm={onConfirm} isDanger {...confirm} />
    </div>
  );
}

// `onProgressReset`: what the page holds is gone on the server.
export default function DangerZone({ onProgressReset }) {
  const { t } = useTranslation();
  const { refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const resetProgress = async () => {
    try {
      await progressAPI.resetProgress();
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
    <Card title={t('settings.danger')}>
      <div className="divide-y divide-line">
        <DangerRow
          title={t('settings.resetProgress')}
          text={t('settings.resetProgressDesc')}
          action={t('settings.reset')}
          confirm={{ title: t('settings.resetTitle'), message: t('settings.resetMessage'), confirmText: t('settings.resetConfirm') }}
          onConfirm={resetProgress}
        />
        <DangerRow
          title={t('settings.deleteAccount')}
          text={t('settings.deleteAccountDesc')}
          action={t('settings.delete')}
          confirm={{ title: t('settings.deleteTitle'), message: t('settings.deleteMessage'), confirmText: t('settings.deleteConfirm') }}
          onConfirm={deleteAccount}
        />
      </div>
    </Card>
  );
}
