import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { progressAPI } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useStateFor } from '../useStateFor';
import { useToast } from '../useToast';

const OFF = { on: false, first: null };

// Marking an exact run of verses as memorized: tap the first, then the last. While it is on, it
// owns the taps on the page. Turning the page calls it off.
export function useMarkMemorized({ currentPage, onSaved }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [{ on, first }, setRun] = useStateFor(currentPage, OFF);
  const [saving, setSaving] = useState(false);
  const cancel = () => setRun(OFF);

  const tap = async (verseKey) => {
    if (!first || verseKey === first) { // the same verse again starts over
      setRun({ on: true, first: first ? null : verseKey });
      return;
    }
    setSaving(true);
    try {
      // In whichever order they were tapped; the server sorts the two ends.
      await progressAPI.updateUnits({ action: 'add', unit: 'verses', ref: { from: first, to: verseKey } });
      showToast(t('library.markVerses.added'), 'success');
      onSaved();
    } catch (error) {
      showToast(apiErrorMessage(error, t), 'error');
    } finally {
      setSaving(false);
      cancel();
    }
  };

  return { on, first, saving, start: () => setRun((run) => ({ ...run, on: true })), cancel, tap };
}
