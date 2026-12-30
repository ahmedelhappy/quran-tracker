import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiRotateCcw } from 'react-icons/fi';
import { useToast } from '../../hooks/useToast';
import { progressAPI } from '../../services/api';
import {
  mergeOrdRanges, subtractOrdRanges, pagesCovered, splitCoverageForSave, coverageFromProgress, toVerseKeyRanges,
} from '../../utils/unitRanges';
import MemorizedUnitPicker from '../MemorizedUnitPicker';
import InfoHint from '../InfoHint';
import ErrorNotice from '../ErrorNotice';
import Button from '../ui/Button';
import Modal from '../ui/Modal';

// Change which pages count as memorized. The same picker as Onboarding's, opened
// on what is stored, showing what the change would add and remove.
export default function EditProgressModal({ isOpen, onClose, onSave, onRetryLoad, progressLoad, memorizedPageNums, partialPages }) {
  // Single source of truth: the selection as VERSE ranges (global ayah numbers).
  //
  // It used to be a set of whole page numbers, which is fine for Juz and page
  // ranges — those start at the top of a page — but wrong for Hizb and
  // quarter-Hizb, whose boundaries fall mid-page. Adjacent hizbs SHARE the page
  // they meet on (rub 126 = pages 315-317, rub 127 = 317-319), so rounding a
  // selection up to whole pages spilled it into both neighbours.
  const [coverage, setCoverage] = useState([]);
  const selectedCount = useMemo(() => pagesCovered(coverage), [coverage]);
  // The picker's own state (tab, search, range rows) starts over with a new key:
  // on every opening and on Start over. It says when its range rows stop being valid.
  const [pickerKey, setPickerKey] = useState(0);
  const [hasRangeErrors, setHasRangeErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();
  const { t } = useTranslation();

  // What was memorized when the editor opened — lets the picker flag (in red)
  // anything the user removes.
  const original = useMemo(() => ({
    pages: new Set(memorizedPageNums),
    coverage: coverageFromProgress(memorizedPageNums, partialPages),
  }), [memorizedPageNums, partialPages]);
  const restoreOriginal = () => {
    setCoverage(coverageFromProgress(memorizedPageNums, partialPages));
    setPickerKey((k) => k + 1);
    setHasRangeErrors(false);
  };
  useEffect(() => {
    if (isOpen) {
      setCoverage(coverageFromProgress(memorizedPageNums, partialPages));
      setPickerKey((k) => k + 1);
      setHasRangeErrors(false);
    }
  }, [isOpen, memorizedPageNums, partialPages]);

  // What this save would change, in verses: nothing to save when both are empty.
  const added = useMemo(() => mergeOrdRanges(subtractOrdRanges(coverage, original.coverage)), [coverage, original]);
  const removed = useMemo(() => mergeOrdRanges(subtractOrdRanges(original.coverage, coverage)), [coverage, original]);
  const changed = added.length > 0 || removed.length > 0;

  const handleSave = async () => {
    setSaving(true);
    let landed = false; // whether any request of this save went through
    try {
      // Save only what the user CHANGED, worked out in verses against what the
      // editor loaded: the verses added and the verses removed. It used to save
      // the whole selection as a replace, which deleted every page the editor
      // did not show — a page marked elsewhere since it loaded, or everything
      // when the load had failed (H-02). Anything the user did not touch is now
      // never sent, so it keeps its dates, reviews and verse segments.
      //
      // Whole pages go through the page delta in one request (a page entirely
      // added was empty before; one entirely removed is empty now); the
      // mid-page remainders — a Hizb boundary, a half page — go through the
      // units endpoint as verse ranges, removals first. Ranges are merged, so a
      // whole hizb of quarters costs one request, not four.
      const add = splitCoverageForSave(added);
      const remove = splitCoverageForSave(removed);
      if (add.fullPages.length || remove.fullPages.length) {
        await progressAPI.changeMemorized({ add: add.fullPages, remove: remove.fullPages });
        landed = true;
      }
      for (const ref of toVerseKeyRanges(remove.leftovers)) {
        await progressAPI.updateUnits({ action: 'remove', unit: 'verses', ref });
        landed = true;
      }
      for (const ref of toVerseKeyRanges(add.leftovers)) {
        await progressAPI.updateUnits({ action: 'add', unit: 'verses', ref });
        landed = true;
      }
      showToast(t('settings.progressUpdated'), 'success');
      onSave();
      onClose();
    } catch (err) {
      console.error('Settings: saving the memorization editor failed', landed ? '(partly saved)' : '', err.response?.status ?? err.code ?? err);
      if (landed) {
        // Part of it went through. Re-seeding the open editor from the reload
        // would silently replace the user's remaining edits with what is
        // stored, so close it and say what happened: the next save is a delta
        // of what is really there.
        showToast(t('settings.progressPartlySaved'), 'error');
        onSave();
        onClose();
      } else {
        // Nothing landed: the selection stays as it is, to try again.
        showToast(t('settings.progressUpdateFailed'), 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="lg"
      title={t('settings.editProgressTitle')}
      footer={(
        <>
          <p role="status" className="me-auto text-sm text-ink-2">
            {progressLoad === 'loading' ? t('settings.progressReloading') : t('units.pages', { count: selectedCount })}
          </p>
          {changed && <Button variant="ghost" icon={FiRotateCcw} onClick={restoreOriginal}>{t('settings.restore')}</Button>}
          {/* The editor saves a delta of what it loaded, so it cannot save while
              that is being reloaded or the reload failed. */}
          <Button onClick={handleSave} loading={saving} disabled={!changed || hasRangeErrors || progressLoad !== 'ready'}>
            {t('settings.save')}
          </Button>
        </>
      )}
    >
      {progressLoad === 'error' && (
        <ErrorNotice className="mb-4" message={t('settings.progressLoadFailed')} onRetry={onRetryLoad} />
      )}
      <MemorizedUnitPicker
        key={pickerKey}
        coverage={coverage}
        setCoverage={setCoverage}
        original={original}
        onRangeErrorsChange={setHasRangeErrors}
      />
      {/* What the three colours mean, once there are any to explain. */}
      {original.coverage.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted">
          {[['bg-brand', 'all'], ['bg-review-soft border border-review-line', 'part'], ['bg-danger-soft border border-danger-line', 'removed']].map(([cls, key]) => (
            <span key={key} className="inline-flex items-center gap-1.5">
              <span className={`w-3.5 h-3.5 rounded ${cls}`} aria-hidden="true" />{t(`settings.legend.${key}`)}
            </span>
          ))}
          <InfoHint text={t('settings.legendHint')} label={t('settings.editProgressTitle')} />
        </div>
      )}
    </Modal>
  );
}
