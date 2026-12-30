import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiFlag, FiMessageSquare, FiPause, FiPlay, FiRefreshCw, FiRepeat } from 'react-icons/fi';
import IconButton from '../../ui/IconButton';
import { PRESSED } from './covers';
import { ActionGroup, ClearColors, CloseButton, PauseOther, StepButton, Swatches, Title } from './parts';

const FLAG = { all: 'fill-current text-danger-ink', some: 'text-danger-ink', none: '' };

function Marks({ marks }) {
  const { t } = useTranslation();
  const { isBusy, onRetry, note, hard } = marks;
  return (
    <>
      <span className="w-px h-6 mx-1 bg-line" aria-hidden="true" />
      {onRetry && <IconButton size="sm" variant="danger" icon={FiRefreshCw} label={t('library.span.loadError')} onClick={onRetry} />}
      <Swatches marks={marks} size="w-5 h-5" />
      <ClearColors marks={marks} />
      {note && (
        <IconButton
          size="sm"
          icon={FiMessageSquare}
          active={note.isThere}
          label={t(note.isThere ? 'library.annotations.editNote' : 'library.annotations.addNote')}
          onClick={note.onPress}
        />
      )}
      <IconButton
        size="sm"
        icon={FiFlag}
        iconClassName={`w-4.5 h-4.5 ${FLAG[hard.cover]}`}
        label={hard.label}
        aria-pressed={PRESSED[hard.cover]}
        data-cover={hard.cover}
        disabled={isBusy}
        onClick={hard.onPress}
      />
    </>
  );
}

const LOOK = {
  bar: 'grow min-w-0 flex items-center gap-1',
  popover: 'fixed left-0 top-0 z-40 max-w-[calc(100vw-1rem)] flex items-center gap-1 ps-4 pe-1.5 py-1.5 bg-surface border border-line rounded-2xl shadow-float select-none',
};

// The actions of a pick on one line: in the reader's bar on a computer, or, after a right-click, beside the
// pointer, with the essentials only.
export default function LineActions({ ref, layout, actions, onClose, style }) {
  const { t } = useTranslation();
  const { title, play, steps, onRepeat, tafsir, marks } = actions;
  const isBar = layout === 'bar';
  return (
    <ActionGroup ref={ref} style={style} className={LOOK[layout]}>
      {isBar && <PauseOther play={play} />}
      <p className={`min-w-0 flex ${isBar ? 'grow ps-2' : 'me-1'}`}><Title>{title}</Title></p>
      {isBar && <StepButton dir={-1} steps={steps} />}
      <IconButton size="sm" variant="solid" icon={play.isPlaying ? FiPause : FiPlay} iconClassName="w-4 h-4" label={play.label} onClick={play.onPress} />
      {isBar && <StepButton dir={1} steps={steps} />}
      {onRepeat && <IconButton size="sm" icon={FiRepeat} label={t('library.audio.repeat')} onClick={onRepeat} />}
      <IconButton size="sm" icon={FiBookOpen} label={tafsir.label} onClick={tafsir.onPress} />
      {marks && <Marks marks={marks} />}
      <CloseButton onClick={onClose} />
    </ActionGroup>
  );
}
