import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiMonitor, FiMoon, FiSun } from 'react-icons/fi';
import { useLanguageSwitch } from '../../hooks/useLanguageSwitch';
import { useTheme } from '../../hooks/useTheme';
import { useToast } from '../../hooks/useToast';
import { singleKeyShortcutsOn, setSingleKeyShortcuts } from '../../utils/shortcutKeys';
import HowToMemorizeModal from '../HowToMemorizeModal';
import Button from '../ui/Button';
import Card from '../ui/Card';
import Segmented from '../ui/Segmented';
import Switch from '../ui/Switch';

// A label and what sets it. `wide` ones (a row of choices) go under their label
// on a phone; a button always fits beside it.
const Row = ({ label, wide = false, children }) => (
  <div className={`flex justify-between gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0 ${wide ? 'flex-col sm:flex-row sm:items-center' : 'items-center'}`}>
    <p className="text-ui font-medium text-ink">{label}</p>
    {children}
  </div>
);

// How the app looks and behaves on this device, and the guides to see again.
export default function PreferencesSettings() {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage } = useLanguageSwitch();
  const [howToOpen, setHowToOpen] = useState(false);
  // Single-key shortcuts (WCAG 2.1.4): a setting of this device, saved the moment
  // it is flipped, because the reader reads it on every keypress. With storage
  // blocked the choice still holds in this tab (shortcutKeys.js) but not past it,
  // which the reader is told, rather than finding them back on in the next tab.
  const [singleKeys, setSingleKeys] = useState(singleKeyShortcutsOn);
  const flipSingleKeys = (on) => {
    if (!setSingleKeyShortcuts(on)) showToast(t('settings.singleKeysTabOnly'), 'info');
    setSingleKeys(on);
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="divide-y divide-line">
          <Row label={t('settings.theme')} wide>
            <Segmented
              label={t('settings.theme')}
              value={theme}
              onChange={setTheme}
              options={[
                { value: 'light', label: t('settings.lightTheme'), icon: FiSun },
                { value: 'dark', label: t('settings.darkTheme'), icon: FiMoon },
                { value: 'auto', label: t('settings.autoTheme'), icon: FiMonitor },
              ]}
            />
          </Row>
          <Row label={t('settings.language')} wide>
            <Segmented
              label={t('settings.language')}
              value={language}
              onChange={setLanguage}
              options={[
                { value: 'en', label: <span lang="en">English</span> },
                { value: 'ar', label: <span lang="ar">العربية</span> },
              ]}
            />
          </Row>
          <div className="py-4 last:pb-0">
            <Switch
              checked={singleKeys}
              onChange={flipSingleKeys}
              label={t('settings.singleKeys')}
              description={t('settings.singleKeysDesc')}
            />
          </div>
        </div>
      </Card>

      <Card title={t('settings.guides')}>
        <div className="divide-y divide-line">
          <Row label={t('settings.showGuide')}>
            <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setHowToOpen(true)}>{t('settings.read')}</Button>
          </Row>
          <Row label={t('settings.dashboardTour')}>
            <Button variant="secondary" size="sm" className="shrink-0" to="/dashboard?tour=1">{t('settings.replay')}</Button>
          </Row>
          <Row label={t('settings.libraryTour')}>
            <Button variant="secondary" size="sm" className="shrink-0" to="/library?tour=1">{t('settings.replay')}</Button>
          </Row>
        </div>
      </Card>
      <HowToMemorizeModal isOpen={howToOpen} onClose={() => setHowToOpen(false)} />
    </div>
  );
}
