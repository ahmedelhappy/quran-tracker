import { useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { usePublicName } from '../../hooks/usePublicName';
import { useToast } from '../../hooks/useToast';
import Button from '../ui/Button';
import Card from '../ui/Card';
import PublicNameField from './PublicNameField';

// One line for those who are not on the board; the name is asked for once they want to be.
export default function JoinCard({ onJoined }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const publicName = usePublicName('leaderboard-public-name');
  const { fieldId, trimmed, isTooShort, isSaving, refuse, save } = publicName;
  const [isOpen, setIsOpen] = useState(false);

  const open = () => {
    flushSync(() => setIsOpen(true));
    document.getElementById(fieldId)?.focus();
  };
  const join = (e) => {
    e.preventDefault();
    if (isTooShort) { refuse(t('settings.community.nameTooShort')); return; }
    save({ leaderboardOptIn: true, displayName: trimmed }, {
      onSaved: () => { showToast(t('leaderboard.joined'), 'success'); onJoined(); },
    });
  };

  return (
    <Card as="div" className="mb-4">
      {!isOpen ? (
        <div className="flex items-center justify-between gap-4">
          <p className="text-ui text-ink-2">{t('leaderboard.notOnIt')}</p>
          <Button size="sm" className="shrink-0" onClick={open}>{t('leaderboard.joinButton')}</Button>
        </div>
      ) : (
        <form onSubmit={join}>
          <PublicNameField publicName={publicName}>
            <Button type="submit" className="h-11 shrink-0" loading={isSaving}>{t('leaderboard.joinButton')}</Button>
          </PublicNameField>
        </form>
      )}
    </Card>
  );
}
