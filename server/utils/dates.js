// Day arithmetic in UTC, the one calendar the server uses. A day is named by its
// YYYY-MM-DD string, and it starts at 00:00 UTC.

const clock = require('./clock');

const MS_PER_DAY = 86400000;

const dayOf = (date) => new Date(date).toISOString().split('T')[0];

// Whether `date` falls on `day` (a YYYY-MM-DD string). No date falls on no day.
const isOnDay = (date, day) => Boolean(date) && dayOf(date) === day;

const startOfDay = (date) => {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
};

// The date given to pages a person already knew: they are due for review today,
// and do not count as today's new pages.
const startOfYesterday = (now = clock.now()) => addDays(startOfDay(now), -1);

module.exports = { MS_PER_DAY, dayOf, isOnDay, startOfDay, addDays, startOfYesterday };
