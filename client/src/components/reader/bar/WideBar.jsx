import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiSidebar, FiSliders } from 'react-icons/fi';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import { TimerChip } from '../../timer/TimerSummary';
import Button from '../../ui/Button';
import IconButton from '../../ui/IconButton';
import PickActions from '../actions/PickActions';
import RecitationMenu from '../recitation/RecitationMenu';
import { ZoomMenu } from '../ZoomControl';
import MarkBar from './MarkBar';
import PlayStatus from './PlayStatus';
import Transport from './Transport';

function PanelButton() {
  const { t } = useTranslation();
  const { layout: { panelShown, togglePanel } } = useReaderContext();
  return (
    <IconButton
      data-testid="sidebar-toggle"
      icon={FiSidebar}
      iconClassName="w-4.5 h-4.5 rtl:-scale-x-100"
      active={panelShown}
      aria-pressed={panelShown}
      label={t(panelShown ? 'library.sidebar.hide' : 'library.sidebar.show')}
      onClick={togglePanel}
    />
  );
}

function SettingsButton() {
  const { t } = useTranslation();
  const { layout, recitation } = useReaderContext();
  const isOpen = layout.sheet === 'audio';
  return (
    <IconButton
      data-audio-toggle
      icon={FiSliders}
      active={isOpen || recitation.repeat.mode !== 'off'}
      label={t('library.audio.settings')}
      aria-expanded={isOpen}
      onClick={() => layout.setSheet(isOpen ? null : 'audio')}
    />
  );
}

function TafsirButton() {
  const { t } = useTranslation();
  const { tafsir } = useReaderContext();
  return (
    <Button
      variant="ghost"
      size="sm"
      data-testid="tafsir-toggle"
      icon={FiBookOpen}
      aria-pressed={tafsir.isOpen}
      className={tafsir.isOpen ? 'bg-brand-soft' : ''}
      onClick={tafsir.toggle}
    >
      {t('library.tafsir')}
    </Button>
  );
}

function RecitationControls() {
  const { layout, stage } = useReaderContext();
  const openTimer = () => {
    layout.setSidebar(true);
    layout.setTimerOpen(true);
  };
  return (
    <>
      <PanelButton />
      {/* A running time would be out of sight with its panel hidden. */}
      {!layout.panelShown && <TimerChip onOpen={openTimer} />}
      <span className="w-px h-6 mx-1 bg-line shrink-0" aria-hidden="true" />
      <Transport />
      <PlayStatus />
      <SettingsButton />
      <ZoomMenu zoom={stage.zoom} />
      <TafsirButton />
    </>
  );
}

// The one bar at the bottom of the window, on a computer: a line between the docked panels. It holds one set of
// controls at a time: the marking of verses, what can be done with what is picked, or the recitation.
export default function WideBar() {
  const { layout, stage: { barRef }, marking, picked } = useReaderContext();
  const controls = () => {
    if (marking.on) return <MarkBar />;
    if (picked.hasActions && !picked.menuShown) return <PickActions layout="bar" />;
    return <RecitationControls />;
  };
  return (
    <div
      ref={barRef}
      data-tour="lib-audio"
      data-keeps-selection
      className="relative w-full max-w-[720px] mx-auto min-h-[60px] ps-2 pe-3 bg-surface border border-line rounded-2xl shadow-float flex items-center gap-1"
    >
      {controls()}
      {layout.sheet === 'audio' && <RecitationMenu onClose={layout.closeSheet} />}
    </div>
  );
}
