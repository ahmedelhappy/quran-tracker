import { useTranslation } from 'react-i18next';
import { FiChevronLeft, FiChevronRight, FiPause, FiSlash, FiX } from 'react-icons/fi';
import { HIGHLIGHT_COLORS } from '../../../data/readerOptions';
import IconButton from '../../ui/IconButton';
import { PRESSED } from './covers';

// What the bars of a pick have in common (`actions`: hooks/reader/usePickActions.js).

const TITLE_ID = 'verse-actions-ref';

export function ActionGroup(props) {
  return <div role="group" aria-labelledby={TITLE_ID} {...props} />;
}

// In a phone's bar a long name takes a second line rather than lose its verse.
export function Title({ isWrapped = false, children }) {
  return (
    <span
      id={TITLE_ID}
      data-testid="popover-verse-ref"
      className={`min-w-0 text-sm font-semibold text-ink ${isWrapped ? 'line-clamp-2 leading-tight' : 'truncate'}`}
    >
      {children}
    </span>
  );
}

export function CloseButton({ onClick }) {
  const { t } = useTranslation();
  return <IconButton size="sm" icon={FiX} label={t('common.close')} onClick={onClick} />;
}

export function StepButton({ dir, steps }) {
  const { t } = useTranslation();
  if (!steps) return null;
  const isBack = dir < 0;
  return (
    <IconButton
      size="sm"
      icon={isBack ? FiChevronLeft : FiChevronRight}
      iconClassName="w-4.5 h-4.5 rtl:rotate-180"
      label={t(isBack ? 'tooltips.prevVerse' : 'tooltips.nextVerse')}
      onClick={() => steps.onStep(dir)}
      disabled={isBack ? steps.isFirst : steps.isLast}
    />
  );
}

export function PauseOther({ play }) {
  const { t } = useTranslation();
  if (!play.onPauseOther) return null;
  return <IconButton size="sm" active icon={FiPause} label={t('tooltips.pause')} onClick={play.onPauseOther} />;
}

const OUTLINE = {
  all: 'outline-2 outline-offset-2 outline-brand-ink',
  some: 'outline-2 outline-dashed outline-offset-2 outline-brand-ink',
  none: '',
};

export function Swatches({ marks, size, onDone }) {
  const { t } = useTranslation();
  return HIGHLIGHT_COLORS.map(({ key, cls, labelKey }) => {
    const cover = marks.colors[key] ?? 'none';
    const label = t(labelKey);
    return (
      <IconButton
        key={key}
        size="sm"
        label={cover === 'some' ? t('library.span.partly', { label }) : label}
        aria-pressed={PRESSED[cover]}
        data-cover={cover}
        disabled={marks.isBusy}
        onClick={() => { marks.onColor(key); onDone?.(); }}
      >
        <span aria-hidden="true" className={`forced-color-adjust-none ${size} rounded-full border border-black/10 ${cls} ${OUTLINE[cover]}`} />
      </IconButton>
    );
  });
}

export function ClearColors({ marks, onDone }) {
  const { t } = useTranslation();
  if (!marks.onClear || !marks.isColored) return null;
  return (
    <IconButton
      size="sm"
      icon={FiSlash}
      label={t('library.annotations.removeHighlight')}
      disabled={marks.isBusy}
      onClick={() => { marks.onClear(); onDone?.(); }}
    />
  );
}
