import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheckSquare } from 'react-icons/fi';
import InfoHint from '../InfoHint';
import TimeTool from '../timer/TimeTool';
import { TimerSummary } from '../timer/TimerSummary';
import TodoList from '../todo/TodoList';
import TodoSummary from '../todo/TodoSummary';
import Button from '../ui/Button';
import Disclosure from '../ui/Disclosure';
import Segmented from '../ui/Segmented';

// Working on the page: testing yourself, the steps of learning a page, marking
// some verses as known, and the timer and list beside them.
export default function Practice({
  selfTest, onSelfTest, canDraw, steps, checkedSteps, onToggleStep, onFullGuide, canMark, onMarkVerses,
  timerOpen, onTimerOpen,
}) {
  const { t } = useTranslation();
  const id = useId();
  const [todoOpen, setTodoOpen] = useState(false);
  return (
    <div>
      <div className="flex items-center gap-1 min-h-9 mb-1">
        <h2 id={`${id}-test`} className="text-ui font-semibold text-ink">{t('library.selfTest.label')}</h2>
        {/* Hiding also says how to use it while drawing, for anyone who can. */}
        <InfoHint
          text={selfTest === 'hide' && canDraw
            ? `${t('library.selfTest.hint.hide')} ${t('library.selfTest.hint.hideDrawing')}`
            : t(`library.selfTest.hint.${selfTest}`)}
          label={t('library.selfTest.label')}
        />
      </div>
      <Segmented
        full
        size="sm"
        label={t('library.selfTest.label')}
        value={selfTest}
        onChange={onSelfTest}
        options={['off', 'hide', 'cover'].map((m) => ({ value: m, label: t(`library.selfTest.mode.${m}`) }))}
        className="mb-2"
      />

      {canMark && (
        <Button variant="ghost" size="sm" icon={FiCheckSquare} className="-ms-3" onClick={onMarkVerses}>{t('library.markVerses.start')}</Button>
      )}

      <Disclosure title={t('library.method.title')}>
        <ol className="pb-1">
          {steps.map((step, i) => (
            <li key={i}>
              <label className="flex items-start gap-2.5 py-1.5 pointer-coarse:py-2.5 text-sm cursor-pointer">
                <input type="checkbox" checked={checkedSteps.has(i)} onChange={() => onToggleStep(i)} className="mt-0.5 w-4 h-4 shrink-0 accent-brand" />
                <span className={checkedSteps.has(i) ? 'line-through text-muted' : 'text-ink-2'}>{step.title}</span>
              </label>
            </li>
          ))}
        </ol>
        <Button variant="ghost" size="sm" className="-ms-3" onClick={onFullGuide}>{t('library.method.fullGuide')}</Button>
      </Disclosure>
      <Disclosure id="reader-tools" title={t('timer.title')} summary={<TimerSummary />} open={timerOpen} onOpenChange={onTimerOpen} bodyClassName="pt-1 pb-3">
        <TimeTool showRecitationOption />
      </Disclosure>
      <Disclosure title={t('todo.title')} summary={<TodoSummary />} open={todoOpen} onOpenChange={setTodoOpen} bodyClassName="pt-1 pb-3">
        <TodoList />
      </Disclosure>
    </div>
  );
}
