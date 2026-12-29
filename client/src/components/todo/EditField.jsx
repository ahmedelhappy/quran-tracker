import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { MAX_TODO_TEXT } from '../../services/todoBackends';
import { useTextDirection } from './useTextDirection';

// An item's text, being edited: Enter saves, Escape cancels, leaving the field saves.
//   onDone(text | null, byKeyboard)   null: cancelled
export default function EditField({ text, onDone }) {
  const { t } = useTranslation();
  const direction = useTextDirection();
  const ref = useRef(null);
  const isFinished = useRef(false);
  const finish = (result, byKeyboard) => {
    if (isFinished.current) return; // Enter also takes the field away, which blurs it
    isFinished.current = true;
    onDone(result, byKeyboard);
  };
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <input
      ref={ref}
      {...direction}
      defaultValue={text}
      maxLength={MAX_TODO_TEXT}
      aria-label={t('todo.editField')}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        e.preventDefault();
        if (e.key === 'Escape') e.stopPropagation();
        finish(e.key === 'Enter' ? e.currentTarget.value : null, true);
      }}
      onBlur={(e) => finish(e.currentTarget.value, false)}
      className="flex-1 min-w-0 h-8 pointer-coarse:h-11 rounded-lg border border-brand-ink bg-surface px-1.5 text-sm pointer-coarse:text-base text-ink focus-visible:outline-offset-[-1px]!"
    />
  );
}
