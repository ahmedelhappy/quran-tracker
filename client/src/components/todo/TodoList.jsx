import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiPlus } from 'react-icons/fi';
import { useTodoActions } from '../../hooks/todo/useTodoActions';
import { useTodos } from '../../hooks/todo/useTodos';
import { useAuth } from '../../hooks/useAuth';
import { useFmtNum } from '../../hooks/useFmtNum';
import { MAX_TODO_TEXT } from '../../services/todo/limits';
import IconButton from '../ui/IconButton';
import { inputCls } from '../ui/styles';
import TodoRows from './TodoRows';
import { useTextDirection } from './useTextDirection';

function QuietButton(props) {
  return (
    <button
      type="button"
      className="min-h-7 pointer-coarse:min-h-11 font-semibold text-brand-ink hover:underline underline-offset-2"
      {...props}
    />
  );
}

function AddForm({ inputRef, isReady, onAdd }) {
  const { t } = useTranslation();
  const direction = useTextDirection();
  const [draft, setDraft] = useState('');
  const text = draft.trim();
  const submit = (e) => {
    e.preventDefault();
    if (!text || !isReady) return;
    setDraft('');
    onAdd(text);
  };
  return (
    <form onSubmit={submit} className="flex items-center gap-1.5">
      <input
        ref={inputRef}
        {...(draft ? direction : {})}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        maxLength={MAX_TODO_TEXT}
        placeholder={t('todo.addPlaceholder')}
        aria-label={t('todo.addLabel')}
        enterKeyHint="done"
        className={`${inputCls} flex-1 min-w-0 h-10 pointer-coarse:h-11 text-sm`}
      />
      <IconButton type="submit" variant="solid" icon={FiPlus} label={t('todo.add')} disabled={!text || !isReady} className="w-10 h-10" />
    </form>
  );
}

// What stands where the items would be.
function NoItems({ status, onRetryLoad }) {
  const { t } = useTranslation();
  const { retrySession } = useAuth();
  const failed = {
    // Signed in, but the session could not be checked: the list is the account's, so it waits for that
    // check rather than showing the guest one.
    unverified: { message: 'todo.sessionUnverified', onRetry: () => retrySession() },
    error: { message: 'todo.loadFailed', onRetry: onRetryLoad },
  }[status];
  if (failed) {
    return (
      <div className="flex flex-col items-start gap-1 py-2 text-sm text-muted">
        {t(failed.message)}
        <QuietButton onClick={failed.onRetry}>{t('common.retry')}</QuietButton>
      </div>
    );
  }
  if (status === 'loading') {
    return (
      <div className="flex flex-col gap-2 py-1" aria-busy="true" aria-label={t('common.loading')}>
        {[0, 1, 2].map((i) => <div key={i} className="h-6 rounded-lg bg-sunken animate-pulse" />)}
      </div>
    );
  }
  return <p className="py-1 text-sm text-muted">{t('todo.empty')}</p>;
}

// "My to-do": a personal list in the reader's sidebar (a tab beside the timer) and on the Dashboard,
// the SAME list in both (services/todo/todoStore.js). Deliberately not called "tasks": on the Dashboard
// that word is the daily memorization plan, which this has nothing to do with.
//
// Add with Enter; tick with the checkbox; edit by double-clicking the text or with the pencil; reorder
// by dragging the grip or with the arrow keys (TodoRow.jsx).
//
// variant 'sidebar' grows with the list (the sidebar scrolls); 'card', the Dashboard's, shrinks to the
// height its box allows, and the items scroll between the field above them and the count below.
export default function TodoList({ variant = 'sidebar' }) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const { items, status, isLocal, store } = useTodos();
  const actions = useTodoActions({ items, store });
  const [announcement, setAnnouncement] = useState('');
  const inputRef = useRef(null);
  const hintId = `${useId()}-hint`;
  const isCard = variant === 'card';
  const left = items.filter(({ done }) => !done).length;

  return (
    <div className={`flex flex-col gap-2 ${isCard ? 'min-h-0' : ''}`} data-testid="todo">
      <AddForm inputRef={inputRef} isReady={!!store} onAdd={actions.add} />

      <div className={isCard ? 'flex-1 min-h-0 overflow-y-auto overscroll-contain -mx-5 px-5' : ''}>
        {items.length > 0 ? (
          <TodoRows
            items={items}
            actions={actions}
            hintId={hintId}
            onMoved={(place) => setAnnouncement(t('todo.moved', { pos: fmtNum(place), total: fmtNum(items.length) }))}
            focusField={() => inputRef.current}
          />
        ) : <NoItems status={status} onRetryLoad={() => store?.retry().catch(() => {})} />}
      </div>

      {items.length > 0 && (
        <div className="flex items-center justify-between gap-2 min-h-7 text-caption text-muted">
          <span>{left ? t('todo.left', { n: fmtNum(left) }) : t('todo.allDone')}</span>
          {left < items.length && <QuietButton onClick={actions.clearCompleted}>{t('todo.clearCompleted')}</QuietButton>}
        </div>
      )}
      {isLocal && <p className="text-caption leading-snug text-muted">{t('todo.localNote')}</p>}

      <p id={hintId} className="sr-only">{t('todo.moveHint')}</p>
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </div>
  );
}
