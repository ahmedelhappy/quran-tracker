import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { annotationsAPI } from '../../services/api';
import { apiErrorMessage } from '../../utils/apiError';
import { useToast } from '../useToast';

// The free labels placed with the drawing tools' T. On the page they are only an icon; the text is
// read in a dialog (`reading`).
export function useTextLabels({ annotations, noteRead }) {
  const { t } = useTranslation();
  const { showToast } = useToast();
  const [reading, setReading] = useState(null);
  const save = async (page, request) => {
    try {
      await request();
      annotations.load([page]);
      annotations.loadSummary();
    } catch (error) {
      showToast(apiErrorMessage(error, t), 'error');
    }
  };
  return {
    reading,
    read: (label) => setReading(label.text),
    stopReading: () => setReading(null),
    create: (page, x, y, text, color) => {
      noteRead();
      return save(page, () => annotationsAPI.create({ pageNumber: page, kind: 'text', x, y, text, color }));
    },
    update: (page, id, patch) => {
      noteRead();
      return save(page, () => annotationsAPI.update(id, patch));
    },
    remove: (page, id) => save(page, () => annotationsAPI.remove(id)),
  };
}
