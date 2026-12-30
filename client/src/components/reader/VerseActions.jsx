import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiChevronLeft, FiChevronRight, FiDroplet, FiFlag, FiMessageSquare, FiPause, FiPlay, FiRefreshCw, FiRepeat, FiSlash, FiX } from 'react-icons/fi';
import IconButton from '../ui/IconButton';
import { HIGHLIGHT_COLORS } from './options';

// What can be done with the verse, or the run of verses, that is picked. The same
// actions in three shapes:
//   bar      in the reader's bottom bar, on a computer: one line
//   popover  beside the pointer, after a right-click: the essentials
//   docked   in the bottom bar on a phone: named buttons, the colours on demand
//
// `colors[key]` and `hard` are 'all' | 'some' | 'none' (a run can be partly
// marked); `note` is null for a run, because a note belongs to one verse. While
// another verse is being recited, `onPauseOther` keeps its pause within reach.
const pressed = (cover) => (cover === 'all' ? true : cover === 'some' ? 'mixed' : false);

function Swatches({ colors, onColor, disabled, size = 'w-6 h-6 pointer-coarse:w-8 pointer-coarse:h-8' }) {
  const { t } = useTranslation();
  return HIGHLIGHT_COLORS.map(({ key, cls, labelKey }) => {
    const cover = colors[key] ?? 'none';
    const label = cover === 'some' ? t('library.span.partly', { label: t(labelKey) }) : t(labelKey);
    return (
      <IconButton key={key} size="sm" label={label} aria-pressed={pressed(cover)} data-cover={cover} disabled={disabled} onClick={() => onColor(key)}>
        <span
          aria-hidden="true"
          className={`forced-color-adjust-none ${size} rounded-full border border-black/10 ${cls} ${
            cover === 'all' ? 'outline-2 outline-offset-2 outline-brand-ink' : cover === 'some' ? 'outline-2 outline-dashed outline-offset-2 outline-brand-ink' : ''}`}
        />
      </IconButton>
    );
  });
}

// A named button of the phone's row, like a tab bar's.
const Named = ({ icon, label, name = label, on = false, tone = '', ...rest }) => {
  const Icon = icon;
  return (
    <button
      type="button"
      aria-label={name}
      className={`flex-1 min-w-0 h-13 rounded-xl inline-flex flex-col items-center justify-center gap-1 text-tab font-medium transition-colors disabled:opacity-40 ${on ? tone || 'bg-brand-soft text-brand-ink' : 'text-ink-2 hover:bg-subtle'}`}
      {...rest}
    >
      <Icon className={`w-5 h-5 ${on && tone ? 'fill-current' : ''}`} aria-hidden="true" />
      <span className="max-w-full truncate">{label}</span>
    </button>
  );
};

export default function VerseActions({
  ref, layout, title, playing, playLabel, onPlay, onPrev, onNext, atStart, atEnd, onPauseOther, tafsirLabel, onTafsir,
  annotate, busy, colors = {}, onColor, onClearColors, note, onNote, hard = 'none', hardLabel, onHard, failed, onRetry,
  onRepeat, onClose, style,
}) {
  const { t } = useTranslation();
  // On a phone the colours take the place of the buttons, and focus goes with them:
  // in to the first colour, and back out to the button that opened them.
  const [colorsOpen, setColorsOpen] = useState(false);
  const rowRef = useRef(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (colorsOpen === wasOpen.current) return;
    wasOpen.current = colorsOpen;
    rowRef.current?.querySelector(colorsOpen ? 'button' : '[data-highlight]')?.focus({ preventScroll: true });
  }, [colorsOpen]);
  const marked = Object.values(colors).some((c) => c !== 'none');
  // In a phone's bar a long name takes a second line rather than lose its verse.
  const heading = (
    <span
      id="verse-actions-ref"
      data-testid="popover-verse-ref"
      className={`min-w-0 text-sm font-semibold text-ink ${layout === 'docked' ? 'line-clamp-2 leading-tight' : 'truncate'}`}
    >
      {title}
    </span>
  );
  const close = <IconButton size="sm" icon={FiX} label={t('common.close')} onClick={onClose} />;
  const step = (dir) => (
    <IconButton
      size="sm"
      icon={dir < 0 ? FiChevronLeft : FiChevronRight}
      iconClassName="w-4.5 h-4.5 rtl:rotate-180"
      label={t(dir < 0 ? 'tooltips.prevVerse' : 'tooltips.nextVerse')}
      onClick={dir < 0 ? onPrev : onNext}
      disabled={dir < 0 ? atStart : atEnd}
    />
  );
  const pauseOther = onPauseOther && <IconButton size="sm" active icon={FiPause} label={t('tooltips.pause')} onClick={onPauseOther} />;
  const root = { ref, role: 'group', 'aria-labelledby': 'verse-actions-ref' };

  if (layout === 'docked') {
    return (
      <div {...root} className="py-1.5">
        <div className="flex items-center gap-1">
          {pauseOther}
          {onPrev && step(-1)}
          <p className="grow min-w-0 flex justify-center text-center">{heading}</p>
          {onNext && step(1)}
          {close}
        </div>
        {colorsOpen ? (
          <div ref={rowRef} className="h-13 flex items-center justify-center gap-1">
            <Swatches colors={colors} onColor={(key) => { onColor(key); setColorsOpen(false); }} disabled={busy} />
            {marked && onClearColors && <IconButton size="sm" icon={FiSlash} label={t('library.annotations.removeHighlight')} disabled={busy} onClick={() => { onClearColors(); setColorsOpen(false); }} />}
            <IconButton size="sm" icon={FiChevronLeft} iconClassName="w-4.5 h-4.5 rtl:rotate-180" label={t('onboarding.back')} onClick={() => setColorsOpen(false)} />
          </div>
        ) : (
          <div ref={rowRef} className="flex gap-1">
            <Named icon={playing ? FiPause : FiPlay} label={t(playing ? 'library.pause' : 'library.act.play')} onClick={onPlay} />
            {onRepeat && <Named icon={FiRepeat} label={t('library.audio.repeat')} onClick={onRepeat} />}
            <Named icon={FiBookOpen} label={t('library.tafsir')} onClick={onTafsir} />
            {annotate && (failed
              ? <Named icon={FiRefreshCw} label={t('common.retry')} name={t('library.span.loadError')} onClick={onRetry} />
              : (
                <>
                  <Named data-highlight="" icon={FiDroplet} label={t('library.act.highlight')} on={marked} aria-expanded={false} disabled={busy} onClick={() => setColorsOpen(true)} />
                  {note != null && <Named icon={FiMessageSquare} label={t('library.act.note')} name={t(note ? 'library.annotations.editNote' : 'library.annotations.addNote')} on={note} onClick={onNote} />}
                  <Named icon={FiFlag} label={t('library.act.hard')} name={hardLabel} on={hard === 'all'} tone="bg-danger-soft text-danger-ink" aria-pressed={pressed(hard)} disabled={busy} onClick={onHard} />
                </>
              ))}
          </div>
        )}
      </div>
    );
  }

  const bar = layout === 'bar';
  return (
    <div
      {...root}
      style={style}
      className={bar
        ? 'grow min-w-0 flex items-center gap-1'
        : 'fixed left-0 top-0 z-40 max-w-[calc(100vw-1rem)] flex items-center gap-1 ps-4 pe-1.5 py-1.5 bg-surface border border-line rounded-2xl shadow-float select-none'}
    >
      {bar && pauseOther}
      <p className={`min-w-0 flex ${bar ? 'grow ps-2' : 'me-1'}`}>{heading}</p>
      {bar && onPrev && step(-1)}
      <IconButton size="sm" variant="solid" icon={playing ? FiPause : FiPlay} iconClassName="w-4 h-4" label={playLabel} onClick={onPlay} />
      {bar && onNext && step(1)}
      {onRepeat && <IconButton size="sm" icon={FiRepeat} label={t('library.audio.repeat')} onClick={onRepeat} />}
      <IconButton size="sm" icon={FiBookOpen} label={tafsirLabel} onClick={onTafsir} />
      {annotate && (
        <>
          <span className="w-px h-6 mx-1 bg-line" aria-hidden="true" />
          {failed && <IconButton size="sm" variant="danger" icon={FiRefreshCw} label={t('library.span.loadError')} onClick={onRetry} />}
          <Swatches colors={colors} onColor={onColor} disabled={busy} size="w-5 h-5" />
          {onClearColors && marked && <IconButton size="sm" icon={FiSlash} label={t('library.annotations.removeHighlight')} disabled={busy} onClick={onClearColors} />}
          {note != null && <IconButton size="sm" icon={FiMessageSquare} active={note} label={t(note ? 'library.annotations.editNote' : 'library.annotations.addNote')} onClick={onNote} />}
          <IconButton
            size="sm"
            icon={FiFlag}
            iconClassName={`w-4.5 h-4.5 ${hard === 'all' ? 'fill-current text-danger-ink' : hard === 'some' ? 'text-danger-ink' : ''}`}
            label={hardLabel}
            aria-pressed={pressed(hard)}
            data-cover={hard}
            disabled={busy}
            onClick={onHard}
          />
        </>
      )}
      {close}
    </div>
  );
}
