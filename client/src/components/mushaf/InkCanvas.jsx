import { useEffect, useRef, useState } from 'react';
import { Pen } from '../../services/pen';
import { highlighterCursor } from '../../utils/highlighterCursor';
import { INK_BOX, isTouched, pathOf, pointIn } from '../../utils/inkShapes';
import { isSecondaryPress } from '../../utils/selfTestCycle';

const VIEW_BOX = [INK_BOX.left, INK_BOX.top, INK_BOX.width, INK_BOX.height].join(' ');
const isPrimaryUp = (e) => e.pointerType === 'mouse' && !(e.buttons & 1);

const Stroke = ({ points, width, tool, color }) => (
  <path d={pathOf(points)} strokeWidth={width} className={`mushaf-stroke mushaf-stroke--${tool} mushaf-stroke--${color}`} />
);

// The highlighter's tip as a cursor: its size follows the page's scale on screen (and so the zoom), its
// colours the theme. Both are read as the pointer moves over the page.
const useTipCursor = (svgRef, { isOn, width, color }) => {
  const [tip, setTip] = useState(null); // { scale, isDark }
  const measure = () => {
    const drawn = svgRef.current?.getBoundingClientRect().width;
    if (!isOn || !drawn) return;
    const scale = Math.round((drawn / INK_BOX.width) * 100) / 100;
    const isDark = document.documentElement.classList.contains('dark');
    setTip((now) => (now?.scale === scale && now.isDark === isDark ? now : { scale, isDark }));
  };
  return { measure, cursor: isOn && tip ? highlighterCursor(width * tip.scale, color, tip.isDark) : undefined };
};

// The page's ink, and while `isActive` the tools on it: the pen and the highlighter draw strokes, the
// eraser takes whole ones away (never text), and the 'text' tool asks for a note at the point pressed
// (`onPlaceText`). The drawing itself is the parent's (`strokes`, `onChange`), so that the toolbar and
// undo act on it.
//
// The right button never draws. A right-click, or Ctrl+click, macOS's own, hands its place on the screen
// to `onSecondaryPress`, so the verse underneath can be acted on without leaving the drawing. Without it
// the press does nothing.
export default function InkCanvas({ strokes, isActive, tool, color, width, onChange, onPlaceText, onSecondaryPress }) {
  const svgRef = useRef(null);
  const penRef = useRef(null); // the stroke being drawn (services/pen.js)
  const isErasingRef = useRef(false);
  const [drawn, setDrawn] = useState(null); // its points
  // The drawing as of now: two strokes can end before the parent has drawn the first.
  const strokesRef = useRef(strokes);
  useEffect(() => { strokesRef.current = strokes; }, [strokes]);
  const { measure, cursor } = useTipCursor(svgRef, { isOn: isActive && tool === 'highlighter', width, color });

  const put = (next) => {
    strokesRef.current = next;
    onChange(next);
  };
  const pointOf = (e) => pointIn(svgRef.current.getBoundingClientRect(), e.clientX, e.clientY);
  const erase = (point) => {
    const kept = strokesRef.current.filter((stroke) => !isTouched(stroke, point));
    if (kept.length !== strokesRef.current.length) put(kept);
  };

  const onDown = (e) => {
    if (!isActive) return;
    if (onSecondaryPress && isSecondaryPress(e)) {
      e.preventDefault();
      onSecondaryPress(e.clientX, e.clientY);
      return;
    }
    if (e.button === 2) return;
    e.preventDefault();
    const point = pointOf(e);
    if (tool === 'text') { onPlaceText(...point); return; }
    svgRef.current.setPointerCapture?.(e.pointerId);
    if (tool === 'eraser') {
      isErasingRef.current = true;
      erase(point);
    } else {
      penRef.current = new Pen(point);
      setDrawn(penRef.current.points);
    }
  };
  const onUp = (e) => {
    svgRef.current?.releasePointerCapture?.(e.pointerId);
    isErasingRef.current = false;
    if (!penRef.current) return;
    const points = penRef.current.end(pointOf(e));
    penRef.current = null;
    setDrawn(null);
    put([...strokesRef.current, { tool, color, width, points }]);
  };
  const onMove = (e) => {
    if (!isActive) return;
    // The primary button let go while another is still held is reported as a move, not an up, and the
    // stroke would go on following the other button. It ends where the primary one was let go.
    if ((penRef.current || isErasingRef.current) && isPrimaryUp(e)) { onUp(e); return; }
    if (isErasingRef.current) erase(pointOf(e));
    if (!penRef.current) { measure(); return; }
    const points = penRef.current.moveTo(pointOf(e), { isStraight: e.shiftKey });
    if (points) setDrawn(points);
  };

  return (
    <svg
      ref={svgRef}
      className={`mushaf-draw-svg${isActive ? ' is-active' : ''}${isActive && tool === 'eraser' ? ' is-eraser' : ''}`}
      viewBox={VIEW_BOX}
      preserveAspectRatio="none"
      style={isActive ? { touchAction: 'none', cursor } : undefined}
      onPointerDown={onDown}
      onPointerEnter={measure}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerLeave={onUp}
      onContextMenu={isActive ? (e) => e.preventDefault() : undefined}
    >
      {strokes.map((stroke, i) => <Stroke key={i} {...stroke} />)}
      {drawn && <Stroke points={drawn} width={width} tool={tool} color={color} />}
    </svg>
  );
}
