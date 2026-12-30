import { useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { FiMinimize2, FiZoomIn, FiZoomOut } from 'react-icons/fi';
import { useEscape, usePressOutside } from '../../hooks/useDismiss';
import { useFmtNum } from '../../hooks/useFmtNum';
import { ZOOM_MAX, ZOOM_MIN } from '../../utils/zoomLevel';
import IconButton from '../ui/IconButton';

// The level comes from the PageZoom (services/zoom/pageZoom.js) by subscription, so that a pinch draws
// these again and not the reader.
function useLevel(zoom) {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();
  const level = useSyncExternalStore(zoom.subscribe, zoom.getLevel);
  return { level, isZoomed: level > ZOOM_MIN, percent: t('common.percent', { n: fmtNum(Math.round(level * 100)) }) };
}

// Smaller, the level, larger, back to the fit. On a touch screen it is the only way to zoom the page: a
// pinch there is the browser's.
export function ZoomRow({ zoom, ...rest }) {
  const { t } = useTranslation();
  const { level, isZoomed, percent } = useLevel(zoom);
  return (
    <div role="group" aria-label={t('library.zoom.group')} {...rest}>
      <IconButton data-testid="zoom-out" icon={FiZoomOut} label={t('library.zoom.out')} onClick={zoom.zoomOut} disabled={!isZoomed} />
      <span data-testid="zoom-level" aria-live="polite" className="min-w-12 text-center text-sm font-semibold tabular-nums text-ink">{percent}</span>
      <IconButton data-testid="zoom-in" icon={FiZoomIn} label={t('library.zoom.in')} onClick={zoom.zoomIn} disabled={level >= ZOOM_MAX} />
      <IconButton data-testid="zoom-fit" icon={FiMinimize2} label={t('library.zoom.fit')} onClick={zoom.reset} disabled={!isZoomed} />
    </div>
  );
}

// A magnifier in the bar that opens the row above itself: zooming is done now and then, so it gets one
// button there and not four.
export function ZoomMenu({ zoom }) {
  const { t } = useTranslation();
  const { isZoomed, percent } = useLevel(zoom);
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);
  usePressOutside([ref], () => setIsOpen(false), isOpen);
  useEscape(() => {
    setIsOpen(false);
    if (ref.current.contains(document.activeElement)) ref.current.querySelector('button').focus();
  }, isOpen);

  const label = isZoomed ? t('library.zoom.toggleZoomed', { pct: percent }) : t('library.zoom.toggle');
  return (
    <div ref={ref} className="relative shrink-0">
      <IconButton
        data-testid="zoom-toggle"
        icon={FiZoomIn}
        active={isOpen || isZoomed}
        aria-expanded={isOpen}
        label={label}
        tooltip={isOpen ? null : label}
        onClick={() => setIsOpen(!isOpen)}
      />
      {isOpen && (
        <ZoomRow
          zoom={zoom}
          data-testid="zoom-panel"
          className="absolute bottom-full mb-3 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-40 flex items-center gap-0.5 rounded-2xl border border-line bg-surface shadow-float p-1"
        />
      )}
    </div>
  );
}
