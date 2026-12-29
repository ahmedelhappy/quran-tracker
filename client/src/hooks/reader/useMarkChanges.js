import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiErrorMessage } from '../../utils/apiError';
import { useFmtNum } from '../useFmtNum';
import { useToast } from '../useToast';

const MAX_OPS = 300;        // the most verses the server changes at once (MAX_BATCH_OPS)
const UNDO_TOAST_MS = 6000; // how long "saved, Undo" stays; its time stands still on hover

// One path for every change of the verses' marks: it is saved, becomes ONE step of the undo
// history, and is confirmed with an Undo button, the touch screen's Ctrl+Z.
export function useMarkChanges({ annotations, history, noteRead }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { showToast } = useToast();
  const [saving, setSaving] = useState(false);
  const busyRef = useRef(false); // one change, undo or redo at a time

  const save = async (ops) => {
    busyRef.current = true;
    setSaving(true);
    try {
      return await annotations.commit(ops);
    } finally {
      busyRef.current = false;
      setSaving(false);
    }
  };

  // What the server said each verse was before is exactly what an undo has to send back.
  const stepFor = (changes, what) => {
    const step = {
      type: 'marks',
      take: async (dir) => {
        if (busyRef.current) return 'busy';
        try {
          await save(changes.map(({ kind, pageNumber, verseKey, before, after }) => (
            { kind, pageNumber, verseKey, value: dir === 'undo' ? before : after })));
          return 'taken';
        } catch {
          showToast(t(dir === 'undo' ? 'library.history.undoFailed' : 'library.history.redoFailed'), 'error', {
            action: { label: t('common.retry'), onClick: () => history.run(dir) },
          });
          return 'failed';
        }
      },
      onTaken: (dir) => showToast(
        t(dir === 'undo' ? 'library.history.undone' : 'library.history.redone', { what: t(`library.history.what.${what}`) }),
        'info',
        { action: history.offer(step, dir === 'undo' ? 'redo' : 'undo'), duration: UNDO_TOAST_MS },
      ),
    };
    return step;
  };

  // `ops`: the state each verse should end in, { kind, pageNumber, verseKey, value }. `what` names
  // the change in the undo's message. Resolves true once it is saved.
  const change = async (ops, what, message) => {
    if (busyRef.current) return false;
    noteRead();
    if (ops.length > MAX_OPS) {
      showToast(t('library.span.tooMany', { max: fmtNum(MAX_OPS) }), 'error');
      return false;
    }
    try {
      const changes = (await save(ops)).filter((r) => r.before !== r.after);
      const step = changes.length ? stepFor(changes, what) : null;
      if (step) history.push(step);
      showToast(message, 'success', step ? { action: history.offer(step, 'undo'), duration: UNDO_TOAST_MS } : undefined);
      return true;
    } catch (error) {
      showToast(apiErrorMessage(error, t), 'error');
      return false;
    }
  };

  return { change, saving };
}
