// How far to scroll so that something on the page is in sight, between two edges.

// The box around several elements.
export const boxAround = (elements) => {
  const rects = elements.map((el) => el.getBoundingClientRect());
  return {
    top: Math.min(...rects.map((r) => r.top)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
    left: Math.min(...rects.map((r) => r.left)),
    right: Math.max(...rects.map((r) => r.right)),
  };
};

// Just enough to bring it in. What is longer than the room there is shows its beginning.
export const nudgeInto = ({ start, end }, room) => {
  if (start >= room.start && end <= room.end) return 0;
  return start < room.start || end - start > room.end - room.start ? start - room.start : end - room.end;
};

// To the middle, or not at all when it is in already.
export const centreInto = ({ start, end }, room) => (start >= room.start && end <= room.end
  ? 0
  : (start + end) / 2 - (room.start + room.end) / 2);
