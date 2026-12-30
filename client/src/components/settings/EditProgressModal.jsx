import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiRotateCcw } from 'react-icons/fi';
import { useToast } from '../../hooks/useToast';
import { saveMemorizedChange } from '../../services/memorized';
import { pagesCovered, subtractOrdRanges } from '../../utils/unitRanges';
import ErrorNotice from '../ErrorNotice';
import InfoHint from '../InfoHint';
import MemorizedUnitPicker from '../picker/MemorizedUnitPicker';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

// What the three colours mean.
function Legend() {
  const { t } = useTranslation();
  const swatches = [
    ['bg-brand', 'all'],
    ['bg-review-soft border border-review-line', 'part'],
    ['bg-danger-soft border border-danger-line', 'removed'],
  ];
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted">
      {swatches.map(([look, key]) => (
        <span key={key} className="inline-flex items-center gap-1.5">
          <span className={`w-3.5 h-3.5 rounded ${look}`} aria-hidden="true" />{t(`settings.legend.${key}`)}
        </span>
      ))}
      <InfoHint text={t('settings.legendHint')} label={t('settings.editProgressTitle')} />
    </div>
  );
}

function ProgressEditor({ memorized, onClose }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const { data: { coverage: stored }, isLoading, failure, reload } = memorized;
  const [coverage, setCoverage] = useState(stored);
  // The picker's own state (tab, search, page rows) starts over with a new key.
  const [round, setRound] = useState(0);
  const [hasRangeErrors, setHasRangeErrors] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const startOver = () => {
    setCoverage(stored);
    setRound(round + 1);
  };
  // What is stored was read again meanwhile.
  const [startedFrom, setStartedFrom] = useState(stored);
  if (startedFrom !== stored) {
    setStartedFrom(stored);
    startOver();
  }

  // What this save would change, in verses: nothing to save when both are empty.
  const change = { added: subtractOrdRanges(coverage, stored), removed: subtractOrdRanges(stored, coverage) };
  const isChanged = change.added.length > 0 || change.removed.length > 0;

  const finish = (...toast) => {
    showToast(...toast);
    reload();
    onClose();
  };
  const save = async () => {
    setIsSaving(true);
    try {
      await saveMemorizedChange(change);
      finish(t('settings.progressUpdated'), 'success');
    } catch (err) {
      const how = err.isPartlySaved ? '(partly saved)' : '';
      console.error('Saving the progress editor failed', how, err.response?.status ?? err.code ?? err);
      // Part of it went through. Starting the open editor over from the reload would silently replace
      // the reader's remaining edits with what is stored, so it closes and says what happened: the
      // next save is a change of what is really there. Nothing went through: the selection stays as
      // it is, to try again.
      if (err.isPartlySaved) finish(t('settings.progressPartlySaved'), 'error');
      else showToast(t('settings.progressUpdateFailed'), 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={t('settings.editProgressTitle')}
      footer={(
        <>
          <p role="status" className="me-auto text-sm text-ink-2">
            {isLoading ? t('settings.progressReloading') : t('units.pages', { count: pagesCovered(coverage) })}
          </p>
          {isChanged && <Button variant="ghost" icon={FiRotateCcw} onClick={startOver}>{t('settings.restore')}</Button>}
          {/* It saves a change of what it loaded, so it cannot save while that is being read again or
              could not be. */}
          <Button onClick={save} loading={isSaving} disabled={!isChanged || hasRangeErrors || isLoading || !!failure}>
            {t('settings.save')}
          </Button>
        </>
      )}
    >
      {failure && <ErrorNotice className="mb-4" message={t('settings.progressLoadFailed')} onRetry={reload} />}
      <MemorizedUnitPicker
        key={round}
        coverage={coverage}
        setCoverage={setCoverage}
        original={stored}
        onRangeErrorsChange={setHasRangeErrors}
      />
      {stored.length > 0 && <Legend />}
    </Modal>
  );
}

// Change which pages count as memorized: the same picker as Onboarding's, opened on what is stored,
// showing what the change would add and remove. Every opening starts from there.
//   memorized   what is stored, as loaded (hooks/useLoad.js over services/memorized.js)
export default function EditProgressModal({ isOpen, memorized, onClose }) {
  return isOpen && memorized.data && <ProgressEditor memorized={memorized} onClose={onClose} />;
}
