import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiCheckSquare } from 'react-icons/fi';
import { useReaderContext } from '../../../hooks/reader/readerContext';
import InfoHint from '../../InfoHint';
import { TimerSummary } from '../../timer/TimerSummary';
import TimeTool from '../../timer/TimeTool';
import TodoList from '../../todo/TodoList';
import TodoSummary from '../../todo/TodoSummary';
import Button from '../../ui/Button';
import Disclosure from '../../ui/Disclosure';
import Segmented from '../../ui/Segmented';

function SelfTest() {
  const { t } = useTranslation();
  const { signedIn, layout, selfTest } = useReaderContext();
  const hint = t(`library.selfTest.hint.${selfTest.style}`);
  // Hiding also says how to use it while drawing, for anyone who can.
  const canDrawOnIt = selfTest.style === 'hide' && signedIn;
  return (
    <>
      <div className="flex items-center gap-1 min-h-9 mb-1">
        <h2 className="text-ui font-semibold text-ink">{t('library.selfTest.label')}</h2>
        <InfoHint text={canDrawOnIt ? `${hint} ${t('library.selfTest.hint.hideDrawing')}` : hint} label={t('library.selfTest.label')} />
      </div>
      <Segmented
        full
        size="sm"
        label={t('library.selfTest.label')}
        value={selfTest.style}
        onChange={(style) => { selfTest.setStyle(style); layout.closeSheet(); }}
        options={['off', 'hide', 'cover'].map((style) => ({ value: style, label: t(`library.selfTest.mode.${style}`) }))}
        className="mb-2"
      />
    </>
  );
}

function MarkVersesButton() {
  const { t } = useTranslation();
  const { signedIn, layout, selection, marking } = useReaderContext();
  if (!signedIn) return null;
  const start = () => {
    layout.closeSheet();
    selection.setVerseKey(null); // so that its actions can't come up while the taps mean something else
    marking.start();
  };
  return <Button variant="ghost" size="sm" icon={FiCheckSquare} className="-ms-3" onClick={start}>{t('library.markVerses.start')}</Button>;
}

// The steps of learning a page, to tick off: the ones of the full guide (HowToMemorizeModal), by their titles.
function Method() {
  const { t } = useTranslation();
  const { layout, methodTicks: { ticked, toggle }, setGuideOpen } = useReaderContext();
  const steps = t('howTo.steps', { returnObjects: true });
  return (
    <Disclosure title={t('library.method.title')}>
      <ol className="pb-1">
        {(Array.isArray(steps) ? steps : []).map(({ title }, i) => (
          <li key={i}>
            <label className="flex items-start gap-2.5 py-1.5 pointer-coarse:py-2.5 text-sm cursor-pointer">
              <input type="checkbox" checked={ticked.has(i)} onChange={() => toggle(i)} className="mt-0.5 w-4 h-4 shrink-0 accent-brand" />
              <span className={ticked.has(i) ? 'line-through text-muted' : 'text-ink-2'}>{title}</span>
            </label>
          </li>
        ))}
      </ol>
      <Button variant="ghost" size="sm" className="-ms-3" onClick={() => { layout.closeSheet(); setGuideOpen(true); }}>{t('library.method.fullGuide')}</Button>
    </Disclosure>
  );
}

// Working on the page: testing yourself, marking some of its verses as known, the steps of learning a page, and
// the timer and the list beside them.
export default function Practice() {
  const { t } = useTranslation();
  const { layout } = useReaderContext();
  const [isTodoOpen, setIsTodoOpen] = useState(false);
  return (
    <div>
      <SelfTest />
      <MarkVersesButton />
      <Method />
      <Disclosure
        id="reader-tools" title={t('timer.title')} summary={<TimerSummary />}
        open={layout.timerOpen} onOpenChange={layout.setTimerOpen} bodyClassName="pt-1 pb-3"
      >
        <TimeTool showRecitationOption />
      </Disclosure>
      <Disclosure
        title={t('todo.title')} summary={<TodoSummary />}
        open={isTodoOpen} onOpenChange={setIsTodoOpen} bodyClassName="pt-1 pb-3"
      >
        <TodoList />
      </Disclosure>
    </div>
  );
}
