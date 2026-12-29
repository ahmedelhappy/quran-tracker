import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { progressAPI } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../useToast';

// Marking an exact run of verses as memorized: tap the first, then the last. While it is on, it
// owns the taps on the page. Turning the page calls it off.
export function useMarkMemorized({ currentPage, onSaved }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [on, setOn] = useState(false);
  const [first, setFirst] = useState(null);
  const [saving, setSaving] = useState(false);
  const cancel = () => { setOn(false); setFirst(null); };

  const [onPage, setOnPage] = useState(currentPage);
  if (onPage !== currentPage) {
    setOnPage(currentPage);
    cancel();
  }

  const tap = async (verseKey) => {
    if (!first) { setFirst(verseKey); return; }
    if (verseKey === first) { setFirst(null); return; } // the same verse again: start over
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

  return { on, first, saving, start: () => setOn(true), cancel, tap };
}
