import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiChevronLeft, FiDroplet, FiFlag, FiMessageSquare, FiPause, FiPlay, FiRefreshCw, FiRepeat } from 'react-icons/fi';
import IconButton from '../../ui/IconButton';
import { PRESSED } from './covers';
import { ActionGroup, ClearColors, CloseButton, PauseOther, StepButton, Swatches, Title } from './parts';

const ON = 'bg-brand-soft text-brand-ink';

// A named button, like a tab bar's. `name` is what it is called where that says more than its label.
function Named({ icon, label, name = label, isOn = false, onLook = ON, isFilled = false, ...rest }) {
  const Icon = icon;
  return (
    <button
      type="button"
      aria-label={name}
      className={`flex-1 min-w-0 h-13 rounded-xl inline-flex flex-col items-center justify-center gap-1 text-tab font-medium transition-colors disabled:opacity-40 ${isOn ? onLook : 'text-ink-2 hover:bg-subtle'}`}
      {...rest}
    >
      <Icon className={`w-5 h-5 ${isFilled ? 'fill-current' : ''}`} aria-hidden="true" />
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
}

function MarkButtons({ marks, onColors }) {
  const { t } = useTranslation();
  const { isBusy, onRetry, isColored, note, hard } = marks;
  if (onRetry) return <Named icon={FiRefreshCw} label={t('common.retry')} name={t('library.span.loadError')} onClick={onRetry} />;
  const isHard = hard.cover === 'all';
  return (
    <>
      <Named
        data-highlight=""
        icon={FiDroplet}
        label={t('library.act.highlight')}
        isOn={isColored}
        aria-expanded={false}
        disabled={isBusy}
        onClick={onColors}
      />
      {note && (
        <Named
          icon={FiMessageSquare}
          label={t('library.act.note')}
          name={t(note.isThere ? 'library.annotations.editNote' : 'library.annotations.addNote')}
          isOn={note.isThere}
          onClick={note.onPress}
        />
      )}
      <Named
        icon={FiFlag}
        label={t('library.act.hard')}
        name={hard.label}
        isOn={isHard}
        onLook="bg-danger-soft text-danger-ink"
        isFilled={isHard}
        aria-pressed={PRESSED[hard.cover]}
        disabled={isBusy}
        onClick={hard.onPress}
      />
    </>
  );
}

function Buttons({ actions: { play, onRepeat, tafsir, marks }, onColors }) {
  const { t } = useTranslation();
  return (
    <>
      <Named
        icon={play.isPlaying ? FiPause : FiPlay}
        label={t(play.isPlaying ? 'library.pause' : 'library.act.play')}
        onClick={play.onPress}
      />
      {onRepeat && <Named icon={FiRepeat} label={t('library.audio.repeat')} onClick={onRepeat} />}
      <Named icon={FiBookOpen} label={t('library.tafsir')} onClick={tafsir.onPress} />
      {marks && <MarkButtons marks={marks} onColors={onColors} />}
    </>
  );
}

function Colors({ marks, onDone }) {
  const { t } = useTranslation();
  return (
    <>
      <Swatches marks={marks} size="w-6 h-6 pointer-coarse:w-8 pointer-coarse:h-8" onDone={onDone} />
      <ClearColors marks={marks} onDone={onDone} />
      <IconButton size="sm" icon={FiChevronLeft} iconClassName="w-4.5 h-4.5 rtl:rotate-180" label={t('onboarding.back')} onClick={onDone} />
    </>
  );
}

// The actions of a pick in a phone's bar: its name, and named buttons under it. The colours come on demand, in
// the place of the buttons, and the focus goes with them: in to the first colour, and back out to the button
// that opened them.
export default function DockedActions({ ref, actions, onClose }) {
  const { title, play, steps, marks } = actions;
  const [isColoring, setIsColoring] = useState(false);
  const rowRef = useRef(null);
  const wasColoringRef = useRef(false);
  useEffect(() => {
    if (isColoring === wasColoringRef.current) return;
    wasColoringRef.current = isColoring;
    rowRef.current.querySelector(isColoring ? 'button' : '[data-highlight]')?.focus({ preventScroll: true });
  }, [isColoring]);
  return (
    <ActionGroup ref={ref} className="py-1.5">
      <div className="flex items-center gap-1">
        <PauseOther play={play} />
        <StepButton dir={-1} steps={steps} />
        <p className="grow min-w-0 flex justify-center text-center"><Title isWrapped>{title}</Title></p>
        <StepButton dir={1} steps={steps} />
        <CloseButton onClick={onClose} />
      </div>
      <div ref={rowRef} className={isColoring && marks ? 'h-13 flex items-center justify-center gap-1' : 'flex gap-1'}>
        {isColoring && marks
          ? <Colors marks={marks} onDone={() => setIsColoring(false)} />
          : <Buttons actions={actions} onColors={() => setIsColoring(true)} />}
      </div>
    </ActionGroup>
  );
}
