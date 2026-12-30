import { useTranslation } from 'react-i18next';
import { FiEdit2 } from 'react-icons/fi';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import Button from '../../ui/Button';
import Modal from '../../ui/Modal';
import Switch from '../../ui/Switch';
import RecitationSettings from '../recitation/RecitationSettings';
import { ZoomRow } from '../ZoomControl';
import Bookmarks from './Bookmarks';
import GoTo from './GoTo';
import Marks from './Marks';
import Practice from './Practice';
import SignInNudge from './SignInNudge';

// What is on the page itself on a computer: the marks shown or hidden, and drawing.
function PageTools() {
  const { t } = useTranslation();
  const { layout, nav, marksVisible, setMarksVisible, drawing } = useReaderContext();
  const draw = () => {
    layout.closeSheet();
    drawing.start(nav.activePage);
  };
  return (
    <>
      <Switch label={t('library.annotations.showAll')} checked={marksVisible} onChange={setMarksVisible} />
      <Button variant="secondary" icon={FiEdit2} className="w-full" onClick={draw}>{t('library.draw.enter')}</Button>
    </>
  );
}

// On a phone the panel (ReaderPanel) comes in two sheets, "Go to" and "Tools", and the recitation's settings
// in a third.
export default function ReaderSheets() {
  const { t } = useTranslation();
  const { signedIn, layout: { sheet, closeSheet }, stage: { zoom } } = useReaderContext();
  return (
    <>
      <Modal open={sheet === 'goto'} onClose={closeSheet} title={t('library.search.goTo')}>
        <div className="space-y-6">
          <GoTo />
          <SignInNudge />
          <Bookmarks />
        </div>
      </Modal>
      <Modal open={sheet === 'audio'} onClose={closeSheet} title={t('library.audio.settings')}><RecitationSettings /></Modal>
      <Modal open={sheet === 'tools'} onClose={closeSheet} title={t('library.tools.title')}>
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-ui font-medium text-ink">{t('library.zoom.group')}</p>
            <ZoomRow zoom={zoom} className="flex items-center gap-0.5" />
          </div>
          {signedIn && <PageTools />}
          <Practice />
          <Marks />
        </div>
      </Modal>
    </>
  );
}
