// The Progress page's calendar of new pages: some weeks at a time, one column a
// week. Days are UTC calendar days, like every date the server sends.
import { DAY_MS, dayNumber, utcDate } from './dates';

const dayKey = (n) => utcDate(n * DAY_MS);
const weekday = (n) => new Date(n * DAY_MS).getUTCDay();

// The number of the first day shown, `page` screenfuls back.
const firstDay = (last, { weekStart = 0, weeks = 26, page = 0 }) =>
  last - ((weekday(last) - weekStart + 7) % 7) - (weeks * (page + 1) - 1) * 7;

// `weeks` columns of seven days, the week beginning on `weekStart` (0 = Sunday). A
// day is { date: 'YYYY-MM-DD', count }, and null when it has not come yet. Always
// every column: a new account's calendar is empty, not one lonely stripe.
export const activityWeeks = (byDate = {}, options = {}) => {
  const last = dayNumber(options.today ?? Date.now());
  const first = firstDay(last, options);
  return Array.from({ length: options.weeks ?? 26 }, (_, w) => Array.from({ length: 7 }, (__, d) => {
    const n = first + w * 7 + d;
    return n > last ? null : { date: dayKey(n), count: byDate[dayKey(n)] || 0 };
  }));
};

// Whether there is anything to look at before the weeks shown.
export const hasEarlier = (byDate = {}, options = {}) => {
  const first = dayKey(firstDay(dayNumber(options.today ?? Date.now()), options));
  return Object.keys(byDate).some((d) => d < first);
};

// The columns with a month named over them: the first to start in it, unless the next name would run into it.
const NAME_COLUMNS = 3;
export const monthColumns = (weeks) => {
  const months = weeks.map(([{ date }]) => date.slice(0, 7));
  const starts = months.flatMap((month, i) => (month === months[i - 1] ? [] : [i]));
  return new Set(starts.filter((start, n) => (starts[n + 1] ?? weeks.length) - start >= NAME_COLUMNS));
};

// How strongly a day is filled in, 0 to 4.
export const levelOf = (count) => {
  if (count <= 2) return Math.max(0, Math.floor(count));
  return count <= 4 ? 3 : 4;
};

// The pages memorized in all, day by day and up to today: [{ time, pages }]. One
// day is no line, so fewer than two points come back as [].
export const runningTotal = (byDate = {}, today = Date.now()) => {
  const last = dayNumber(today);
  let pages = 0;
  const points = Object.keys(byDate).sort().map((d) => {
    pages += byDate[d];
    return { time: Date.parse(`${d}T00:00:00Z`), pages };
  });
  const end = points.at(-1);
  if (end && end.time < last * DAY_MS) points.push({ time: last * DAY_MS, pages });
  return points.length < 2 ? [] : points;
};
