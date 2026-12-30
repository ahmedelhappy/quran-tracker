import { useTranslation } from 'react-i18next';
import { FiCheck, FiRotateCcw, FiRotateCw, FiTrash2 } from 'react-icons/fi';
import { DRAW_TOOLS, INK_COLORS } from '../../data/readerOptions';
import InfoHint from '../InfoHint';
import Button from '../ui/Button';
import IconButton from '../ui/IconButton';

// The drawing tools: what to draw with, in what colour, and undo, redo, clear and
// done. `docked` fills the phone's bottom bar; otherwise it is a small panel the
// reader hangs under the page's pencil.
export default function DrawTools({
  docked = false, tool, onTool, color, onColor, canUndo, canRedo, canClear, onUndo, onRedo, onClear, onDone,
}) {
  const { t } = useTranslation();
  // The tools run 1 2 3 4 from the left in both languages (dir="ltr" on their
  // group only): they mirror the keyboard's number row. Their numbers stay Western
  // digits in Arabic too, because they label keycaps.
  const tools = (
    <div dir="ltr" role="group" aria-label={t('library.draw.tools')} className="flex items-center gap-0.5">
      {DRAW_TOOLS.map((tl) => {
        const label = t('library.draw.toolKeys', { tool: t(tl.labelKey), num: tl.num, key: tl.key.toUpperCase() });
        const Icon = tl.icon;
        return (
          <IconButton
            key={tl.k}
            label={docked ? t(tl.labelKey) : label}
            aria-keyshortcuts={`${tl.num} ${tl.key.toUpperCase()}`}
            aria-pressed={tool === tl.k}
            variant={tool === tl.k ? 'solid' : 'ghost'}
            onClick={() => onTool(tl.k)}
          >
            <Icon className="w-4.5 h-4.5" aria-hidden="true" />
          </IconButton>
        );
      })}
    </div>
  );
  // An eraser has no colour, but the row keeps its place so nothing jumps. In the
  // phone's bar the colours give way to the buttons beside them on a narrow screen.
  const colors = (
    <div
      role="group"
      aria-label={t('library.draw.colors')}
      className={`${docked ? 'min-w-0 grid grid-flow-col auto-cols-[minmax(2rem,2.75rem)]' : 'flex items-center'} ${tool === 'eraser' ? 'invisible' : ''}`}
    >
      {INK_COLORS.map(({ key, cls, labelKey }) => (
        <IconButton key={key} size="sm" className={docked ? 'w-full!' : ''} label={t(labelKey)} aria-pressed={color === key} onClick={() => onColor(key)}>
          <span aria-hidden="true" className={`forced-color-adjust-none w-5 h-5 rounded-full border border-black/10 dark:border-white/25 ${cls} ${color === key ? 'outline-2 outline-offset-2 outline-brand-ink' : ''}`} />
        </IconButton>
      ))}
    </div>
  );
  const history = (
    <div className="flex items-center gap-0.5">
      <IconButton icon={FiRotateCcw} label={t('library.draw.undo')} onClick={onUndo} disabled={!canUndo} />
      <IconButton icon={FiRotateCw} label={t('library.draw.redo')} onClick={onRedo} disabled={!canRedo} />
      <IconButton icon={FiTrash2} variant="danger" label={t('library.draw.clear')} onClick={onClear} disabled={!canClear} />
    </div>
  );
  const done = <Button size="sm" icon={FiCheck} onClick={onDone}>{t('library.draw.done')}</Button>;

  return docked ? (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-2">{tools}{done}</div>
      <div className="flex items-center justify-between gap-2">{colors}{history}</div>
    </div>
  ) : (
    <>
      <div className="flex items-center justify-between gap-1">{tools}<InfoHint text={t('hints.drawTools')} label={t('library.draw.tools')} /></div>
      {colors}
      <div className="flex items-center justify-between gap-2 border-t border-line pt-1.5">{history}{done}</div>
    </>
  );
}
