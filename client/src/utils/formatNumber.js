// One decimal place, with a trailing ".0" dropped: 75.57142857142857 -> 75.6,
// and a whole 76 still reads "76" rather than "76.0".
//
// Page totals became fractional when sub-page progress (`segments`) landed — half
// a page counts as 0.5 — so every place that PRINTS a total goes through here.
// Values that are only compared or plotted (badge thresholds, chart points) keep
// their full precision on purpose.
export const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

// Western digits to Arabic-Indic ones, and the point between two digits to the
// Arabic decimal separator: 12 -> '١٢', 7.5 -> '٧٫٥'. Everything else is kept.
export const toArabicDigits = (n) =>
  String(n).replace(/(\d)\.(?=\d)/g, '$1٫').replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)]);

// Arabic-Indic (٠-٩) and Eastern Arabic-Indic (۰-۹) digits to Western ones; the rest is kept.
export const toWesternDigits = (text) =>
  String(text).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) & 0xf));

// What was typed into a number field, as Western digits: '٥٠' and '۵۰' are '50', and
// '٧٫٥' or '7,5' is '7.5' where a point is allowed. Anything else is dropped, so a
// half-typed number ('', '7.') passes through as it is.
export const typedNumber = (text, { decimal = false } = {}) => {
  const ascii = toWesternDigits(text).replace(/[٫,،]/g, '.').replace(/[^\d.]/g, '');
  if (!decimal) return ascii.replace(/\..*$/, '');
  const [whole, ...rest] = ascii.split('.');
  return rest.length ? `${whole}.${rest.join('')}` : whole;
};

// A short list of page numbers for a sentence: "3, 12, 40" or "٣، ١٢، ٤٠", with
// the rest summed up past `max` so a long list can't swamp a toast.
export const formatPageList = (pages, isArabic, max = 8) => {
  const shown = pages.slice(0, max).map((n) => (isArabic ? toArabicDigits(n) : String(n)));
  const more = pages.length - shown.length;
  const tail = more > 0 ? ` (+${isArabic ? toArabicDigits(more) : more})` : '';
  return shown.join(isArabic ? '، ' : ', ') + tail;
};

// The parts of a one-line label, side by side: "Aal-Imran · 50". Never a dot in
// Arabic: beside a number it is a zero ("· ٥٠" reads as ٥٠٠), so a comma stands there.
export const partSeparator = (isArabic) => (isArabic ? '، ' : ' · ');
export const joinParts = (parts, isArabic) => parts.filter(Boolean).join(partSeparator(isArabic));
