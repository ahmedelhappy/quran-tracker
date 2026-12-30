import { useTranslation } from 'react-i18next';
import { FiX } from 'react-icons/fi';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import Button from '../../ui/Button';
import IconButton from '../../ui/IconButton';

const TextButton = (props) => <Button variant="ghost" size="sm" className="shrink-0 px-2!" {...props} />;

// A page that is being recited from memory: how to uncover it, uncovering or covering all of it at once, and the
// way out. Above the page on a computer, in the bottom bar on a phone.
export default function SelfTestBar({ className = '' }) {
  const { t } = useTranslation();
  const { layout, selfTest, picking } = useReaderContext();
  const { style, started } = selfTest;
  const isHiding = style === 'hide';
  const cue = style === 'cover' && !layout.canHover ? 'coverTouch' : style;
  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <p className="min-w-0 text-caption leading-snug text-ink-2">
        {t(picking.isTestingInk ? 'library.selfTest.hint.hideDrawing' : `library.selfTest.cue.${cue}`)}
      </p>
      {isHiding && <TextButton onClick={selfTest.revealAll}>{t('library.selfTest.revealAll')}</TextButton>}
      {isHiding && started && <TextButton onClick={selfTest.hideAll}>{t('library.selfTest.hideAll')}</TextButton>}
      <IconButton size="sm" icon={FiX} label={t('library.selfTest.stop')} onClick={() => selfTest.setStyle('off')} />
    </div>
  );
}
