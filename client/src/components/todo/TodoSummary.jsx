import { useTranslation } from 'react-i18next';
import { LuListTodo } from 'react-icons/lu';
import { useFmtNum } from '../../hooks/useFmtNum';
import { useTodos } from '../../hooks/todo/useTodos';

// The list in one line, for when it is folded: how many are left.
export default function TodoSummary() {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { items, status } = useTodos();
  if (status !== 'ready' || items.length === 0) return null;
  const left = items.filter(({ done }) => !done).length;
  return (
    <span className="inline-flex items-center gap-1 text-caption font-medium text-muted">
      <LuListTodo className="w-3.5 h-3.5" aria-hidden="true" />
      {left ? t('todo.left', { n: fmtNum(left) }) : t('todo.allDone')}
    </span>
  );
}
