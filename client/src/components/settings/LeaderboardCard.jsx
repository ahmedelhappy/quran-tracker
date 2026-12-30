import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../hooks/useAuth';
import { usePublicName } from '../../hooks/usePublicName';
import { useToast } from '../../hooks/useToast';
import PublicNameField from '../leaderboard/PublicNameField';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Switch from '../ui/Switch';

// Being on the leaderboard, and the one name others see there. Saved here and now
// (a switch, and a button beside the field), apart from the page's Save bar.
export default function LeaderboardCard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { showToast } = useToast();
  const publicName = usePublicName('settings-public-name');
  const { trimmed, isTooShort, isChanged, isSaving, refuse, save } = publicName;
  const [isOnIt, setIsOnIt] = useState(!!user?.leaderboardOptIn);
  const saveWith = (changes, onFailed) =>
    save(changes, { failed: 'settings.saveFailed', onSaved: () => showToast(t('settings.saved'), 'success'), onFailed });

  const toggle = (next) => {
    if (next && isTooShort) { refuse(t('settings.community.nameRequired')); return; }
    setIsOnIt(next); // shown at once, and taken back if it cannot be saved
    saveWith({ leaderboardOptIn: next, ...(next && { displayName: trimmed }) }, () => setIsOnIt(!next));
  };
  const saveName = (e) => {
    e.preventDefault();
    if (trimmed && isTooShort) { refuse(t('settings.community.nameTooShort')); return; }
    saveWith({ displayName: trimmed || null });
  };

  return (
    <Card title={t('nav.leaderboard')}>
      <Switch
        checked={isOnIt}
        onChange={toggle}
        disabled={isSaving}
        label={t('settings.community.optInLabel')}
        description={t('settings.community.optInHint')}
      />
      <form onSubmit={saveName} className="mt-5 max-w-sm">
        <PublicNameField publicName={publicName}>
          <Button type="submit" variant="secondary" className="h-11" disabled={isSaving || !isChanged}>{t('settings.save')}</Button>
        </PublicNameField>
      </form>
    </Card>
  );
}
