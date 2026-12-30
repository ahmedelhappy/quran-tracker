// What the reader's marking tools offer, shared by the reader itself (its keys and
// its state) and the bars that draw them.
import { BsEraser } from 'react-icons/bs';           // Feather has no eraser
import { FiPenTool, FiType } from 'react-icons/fi';
import { LuHighlighter } from 'react-icons/lu';      // nor a highlighter

// Highlight colours (the server's Annotation colour enum). `cls` fills the swatch.
export const HIGHLIGHT_COLORS = [
  { key: 'yellow', cls: 'bg-yellow-300', labelKey: 'library.annotations.colorYellow' },
  { key: 'green', cls: 'bg-emerald-300', labelKey: 'library.annotations.colorGreen' },
  { key: 'blue', cls: 'bg-blue-300', labelKey: 'library.annotations.colorBlue' },
  { key: 'pink', cls: 'bg-pink-300', labelKey: 'library.annotations.colorPink' },
];

// Ink colours: the same, plus a dark pen (the server's stroke-colour set).
export const INK_COLORS = [
  { key: 'ink', cls: 'bg-gray-800 dark:bg-gray-200', labelKey: 'library.annotations.colorInk' },
  { key: 'yellow', cls: 'bg-yellow-300', labelKey: 'library.annotations.colorYellow' },
  { key: 'green', cls: 'bg-emerald-300', labelKey: 'library.annotations.colorGreen' },
  { key: 'blue', cls: 'bg-blue-400', labelKey: 'library.annotations.colorBlue' },
  { key: 'pink', cls: 'bg-pink-400', labelKey: 'library.annotations.colorPink' },
];

// The drawing tools, in print order, each with the two keys that pick it: a letter
// and a number. The order IS the numbering.
export const DRAW_TOOLS = [
  { k: 'pen', key: 'p', num: '1', icon: FiPenTool, labelKey: 'library.draw.pen' },
  { k: 'highlighter', key: 'h', num: '2', icon: LuHighlighter, labelKey: 'library.draw.highlighter' },
  { k: 'eraser', key: 'e', num: '3', icon: BsEraser, labelKey: 'library.draw.eraser' },
  { k: 'text', key: 't', num: '4', icon: FiType, labelKey: 'library.draw.text' },
];

// The first page of each Juz, in order.
export const JUZ_START_PAGES = [
  1, 22, 42, 62, 82, 102, 122, 142, 162, 182,
  202, 222, 242, 262, 282, 302, 322, 342, 362, 382,
  402, 422, 442, 462, 482, 502, 522, 542, 562, 582,
];

export const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
// How often a verse or a passage can be said. Inside a passage "once" is a choice
// too, or it could no longer be played straight through.
export const REPEAT_COUNTS = [2, 3, 5, Infinity];
export const VERSE_COUNTS = [1, ...REPEAT_COUNTS];
