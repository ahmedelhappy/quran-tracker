// The highlighter's pointer: a circle the size of the tip it paints, filled with the chosen colour at
// the stroke's own opacity, so it previews exactly the mark a drag will leave (the pen keeps its
// crosshair). A thin contrast ring keeps yellow visible on cream paper. An inline SVG with the hotspot at
// its centre, and `crosshair` in case a custom cursor is refused.

// The `.mushaf-stroke--*` colours of index.css.
const COLORS = { ink: '#1f2937', yellow: '#f4b400', green: '#17a673', blue: '#3b82f6', pink: '#ec4899' };
const LIGHT = { ...COLORS, ring: 'rgba(0,0,0,0.55)', opacity: 0.35 };
const DARK = { ...COLORS, ink: '#e8e2d2', ring: 'rgba(255,255,255,0.7)', opacity: 0.42 };
const [SMALLEST, LARGEST] = [10, 96]; // px

export const highlighterCursor = (diameter, color, isDark) => {
  const theme = isDark ? DARK : LIGHT;
  const fill = theme[color] ?? theme.yellow;
  const d = Math.round(Math.min(LARGEST, Math.max(SMALLEST, diameter)));
  const size = d + 4;
  const c = size / 2;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>`
    + `<circle cx='${c}' cy='${c}' r='${d / 2 + 0.5}' fill='none' stroke='${theme.ring}' stroke-width='1'/>`
    + `<circle cx='${c}' cy='${c}' r='${d / 2 - 0.75}' fill='${fill}' fill-opacity='${theme.opacity}' stroke='${fill}' stroke-width='1.5'/>`
    + '</svg>';
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(c)} ${Math.round(c)}, crosshair`;
};
