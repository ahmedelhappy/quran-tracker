// What the flows in the reader share: getting there, a verse to press, and something to listen to.
import { expect, createAccount, signIn } from './test.js';

export const isPhone = (testInfo) => testInfo.project.name === 'mobile';

// A verse's first word: what a click, a right-click or a drag starts on.
export const verse = (page, key) => page.locator(`[data-verse-key="${key}"][data-word-position="1"]`);

// A new reader, on page 50: 3:1 to 3:9. The pages on both sides of it are in e2e/fixtures as well.
export const openReader = async (page, request, label, onboard = { dailyNewPages: 1 }) => {
  await signIn(page, await createAccount(request, { label, onboard }));
  await page.goto('/library?page=50');
  await expect(verse(page, '3:2')).toBeVisible();
};

const RATE = 8000; // samples a second, a byte each

// A WAV file with nothing to hear.
const silence = (seconds) => {
  const samples = Math.round(RATE * seconds);
  const wav = Buffer.alloc(44 + samples, 0x80);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + samples, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(RATE, 24);
  wav.writeUInt32LE(RATE, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(samples, 40);
  return wav;
};

const RECITATIONS = /^https:\/\/(cdn\.islamic\.network|everyayah\.com)\//;

// Every verse of every reciter, `seconds` long. Without it they cannot be reached (support/test.js).
export const giveRecitation = (page, { seconds }) => page.route(RECITATIONS, (route) => route.fulfill({
  contentType: 'audio/wav',
  headers: { 'access-control-allow-origin': '*' },
  body: silence(seconds),
}));
