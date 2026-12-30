import { useTranslation } from 'react-i18next';
import { moved } from '../../utils/rowDrag';
import { useFmtNum } from '../useFmtNum';
import { useToast } from '../useToast';

// What can be done to the list (`store`: services/todo/todoStore.js). The list changes at once; a change
// that fails is taken back by the store, and said here. Deleting offers Undo.
export function useTodoActions({ items, store }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { showToast } = useToast();
  const onFailed = (err) => showToast(t(err?.code === 'TODO_LIMIT' ? 'todo.full' : 'todo.saveFailed'), 'error');
  const sayRemoved = (message, removed) => showToast(message, 'success', {
    action: { label: t('todo.undo'), onClick: () => store.restore(removed).catch(onFailed) },
  });

  return {
    add: (text) => store.add(text).catch(onFailed),
    toggle: ({ _id, done }) => store.update(_id, { done: !done }).catch(onFailed),
    rename: ({ _id }, text) => store.update(_id, { text }).catch(onFailed),
    move: (from, to) => store.reorder(moved(items.map(({ _id }) => _id), from, to)).catch(onFailed),
    remove: ({ _id, text, done }, index) => store.remove(_id)
      .then(() => sayRemoved(t('todo.removed'), [{ _id, text, done, index }]))
      .catch(onFailed),
    clearCompleted: () => store.clearCompleted()
      .then(({ removed: { length: count }, removed }) => {
        if (count) sayRemoved(t('todo.cleared', { count, n: fmtNum(count) }), removed);
      })
      .catch(onFailed),
  };
}
