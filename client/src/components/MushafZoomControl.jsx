import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { FiZoomIn, FiZoomOut, FiMinimize2 } from 'react-icons/fi';
import IconButton from './ui/IconButton';
import { ZOOM_MIN, ZOOM_MAX } from '../hooks/useMushafZoom';

// The reader's zoom: smaller, the level, larger, back to fit.
//
// `inline` is the row itself, for the phone's Tools sheet. Otherwise it is a
// magnifier in the reader's bar that opens the row above itself: zooming is a thing
// one does now and then, so the bar gives it one button, not four. On touch screens
// this is the only way to zoom the page (a pinch there is left to the browser).
//
// It subscribes to the zoom store directly, so a pinch re-renders this and not
// the reader.
export default function MushafZoomControl({ zoom, fmtNum, inline = false }) {
  const { t } = useTranslation();
  const level = useSyncExternalStore(zoom.store.subscribe, zoom.store.get);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const zoomed = level > ZOOM_MIN;
  const pct = t('library.zoom.percent', { n: fmtNum(Math.round(level * 100)) });

  // Closes the way the reader's other menus do: a press anywhere else (capture
  // phase, never swallowed), or Escape — which it takes, so the same key doesn't
  // also close the panel or selection underneath.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      if (rootRef.current?.contains(document.activeElement)) rootRef.current.querySelector('[data-testid="zoom-toggle"]')?.focus();
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const row = (
    <>
      <IconButton data-testid="zoom-out" icon={FiZoomOut} label={t('library.zoom.out')} onClick={zoom.zoomOut} disabled={!zoomed} />
      <span data-testid="zoom-level" aria-live="polite" className="min-w-12 text-center text-sm font-semibold tabular-nums text-ink">{pct}</span>
      <IconButton data-testid="zoom-in" icon={FiZoomIn} label={t('library.zoom.in')} onClick={zoom.zoomIn} disabled={level >= ZOOM_MAX} />
      <IconButton data-testid="zoom-fit" icon={FiMinimize2} label={t('library.zoom.fit')} onClick={zoom.reset} disabled={!zoomed} />
    </>
  );
  if (inline) return <div role="group" aria-label={t('library.zoom.group')} className="flex items-center gap-0.5">{row}</div>;

  const label = zoomed ? t('library.zoom.toggleZoomed', { pct }) : t('library.zoom.toggle');
  return (
    <div ref={rootRef} className="relative shrink-0">
      <IconButton data-testid="zoom-toggle" active={open || zoomed} aria-expanded={open} label={label} tooltip={open ? null : label} onClick={() => setOpen((o) => !o)}>
        <FiZoomIn className="w-[18px] h-[18px]" aria-hidden="true" />
      </IconButton>
      {open && (
        <div
          role="group"
          aria-label={t('library.zoom.group')}
          data-testid="zoom-panel"
          className="absolute bottom-full mb-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-40 flex items-center gap-0.5 rounded-2xl border border-line bg-surface shadow-float p-1"
        >
          {row}
        </div>
      )}
    </div>
  );
}
