export const MARGIN = 8; // px a floating box keeps from the window's edges

const clamp = (n, least, most) => Math.max(least, Math.min(n, most));

// Where a floating box goes beside the element it belongs to: centred on it, on the side asked for while
// there is room there, and inside the window.
//   anchor     the element's box; `width` and `height` are the floating one's own
//   side       'top' or 'bottom'
//   centre     (answered) where the middle of the anchor is, from the box's left edge: an arrow's place
export const placeBeside = (anchor, { width, height }, { side, gap }) => {
  const isRoomAbove = anchor.top - gap - height >= MARGIN;
  const isRoomBelow = anchor.bottom + gap + height <= window.innerHeight - MARGIN;
  const isAbove = side === 'top' ? isRoomAbove : isRoomAbove && !isRoomBelow;
  const middle = anchor.left + anchor.width / 2;
  const left = clamp(middle - width / 2, MARGIN, window.innerWidth - width - MARGIN);
  return { top: isAbove ? anchor.top - gap - height : anchor.bottom + gap, left, isAbove, centre: middle - left };
};

// Where a list goes that opens over its button: above it, its END edge in line with the button's (the right one
// in English, the left one in Arabic), as tall as there is room for between `least` and `most`. As a style: it
// hangs from its bottom, so it stays on the button while what is in it changes.
export const placeOver = (button, { width, least, most, gap, margin, isArabic }) => {
  const wide = Math.min(width, window.innerWidth - 2 * margin);
  return {
    width: wide,
    left: clamp(isArabic ? button.left : button.right - wide, margin, window.innerWidth - margin - wide),
    bottom: window.innerHeight - button.top + gap,
    maxHeight: clamp(button.top - gap - margin, least, most),
  };
};
