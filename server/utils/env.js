// Reads a setting that must be a whole number above 0. Anything else falls back to the
// default with a warning (once per variable and value), so a typo shows up in the logs
// instead of looking like an outage: parseInt would have read "20s" as a 20 ms deadline and
// "2e4" as 2 ms, failing every request that uses it.
const warned = new Set();
const envInt = (name, fallback) => {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (Number.isInteger(n) && n > 0) return n;
  if (!warned.has(`${name}=${raw}`)) {
    warned.add(`${name}=${raw}`);
    console.warn(`${name}=${JSON.stringify(raw)} is not a whole number above 0; using ${fallback}`);
  }
  return fallback;
};

module.exports = { envInt };
