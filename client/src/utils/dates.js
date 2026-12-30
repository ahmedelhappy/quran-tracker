// Days as the server counts them: calendar days in UTC.
export const DAY_MS = 86_400_000;

export const dayNumber = (when = Date.now()) => Math.floor(new Date(when).getTime() / DAY_MS);

// '2026-12-29'
export const utcDate = (when = Date.now()) => new Date(when).toISOString().slice(0, 10);

export const daysSince = (when, now = Date.now()) => dayNumber(now) - dayNumber(when);

// For picking something new each day. The reader's own day, unlike the rest.
export const dayOfYear = (now = new Date()) => Math.floor((now - new Date(now.getFullYear(), 0, 0)) / DAY_MS);
