const HELD_MS = 60000;

// Answers true in exactly ONE of the tabs that ask for `name` within a minute. The browser grants a Web Lock to one
// tab at a time, and it is held for that minute, so the others come back empty-handed. (Looking at localStorage alone
// is not enough: each tab sees the others' writes slightly late.) Without Web Locks every tab is told yes.
export const claimOnce = (name) => new Promise((resolve) => {
  if (!navigator.locks?.request) { resolve(true); return; }
  navigator.locks.request(name, { ifAvailable: true }, (lock) => {
    resolve(!!lock);
    return lock ? new Promise((done) => setTimeout(done, HELD_MS)) : undefined;
  }).catch(() => resolve(true));
});
