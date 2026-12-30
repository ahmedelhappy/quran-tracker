import { useTranslation } from 'react-i18next';
import { useReaderContext } from '../../hooks/reader/readerContext';
import ConfirmModal from '../ConfirmModal';
import HowToMemorizeModal from '../HowToMemorizeModal';
import Modal from '../ui/Modal';

// What the reader asks or shows over the whole page.
export default function ReaderDialogs() {
  const { t } = useTranslation();
  const { bookmarks, labels, drawing, guideOpen, setGuideOpen } = useReaderContext();
  return (
    <>
      <Modal open={labels.reading != null} onClose={labels.stopReading} title={t('library.draw.noteTitle')}>
        <p dir="auto" className="text-ui leading-relaxed text-ink whitespace-pre-wrap break-words">{labels.reading}</p>
      </Modal>
      <ConfirmModal {...bookmarks.confirmProps} />
      <ConfirmModal
        isOpen={drawing.asking === 'leave'}
        onClose={drawing.stopAsking}
        onConfirm={() => drawing.stop({ discard: true })}
        title={t('library.draw.unsavedTitle')}
        message={t('library.draw.unsavedMessage')}
        confirmText={t('library.draw.discardAndLeave')}
        isDanger
      />
      <ConfirmModal
        isOpen={drawing.asking === 'clear'}
        onClose={drawing.stopAsking}
        onConfirm={drawing.clear}
        title={t('library.draw.clearTitle')}
        message={t('library.draw.clearMessage')}
        confirmText={t('library.draw.clear')}
        isDanger
      />
      <HowToMemorizeModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
}
