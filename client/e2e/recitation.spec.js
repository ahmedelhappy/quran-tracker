// Listening: verse after verse with the page turning along, a passage that repeats, and a
// recitation that cannot be reached. The sound is a silence of a second or so (support/reader.js).
import { test, expect } from './support/test.js';
import { giveRecitation, openReader, verse } from './support/reader.js';

// Every verse recited from now on, in order. The tint moves with the sound, and this misses none,
// however short it was.
const logRecited = (page) => page.evaluate(() => {
  window.recited = [];
  const note = () => {
    const key = document.querySelector('.mushaf-word.is-playing')?.dataset.verseKey;
    if (key && key !== window.recited.at(-1)) window.recited.push(key);
  };
  new MutationObserver(note).observe(document.body, { subtree: true, childList: true, attributeFilter: ['class'] });
});
const recited = (page) => page.evaluate(() => window.recited);

// The recitation's own button: in the bar on a computer, beside Tools on a phone.
const listen = (page) => page.getByRole('button', { name: /^(Play|Listen to) the recitation$/ }).click();

test('the recitation goes from verse to verse, and the page turns with it', async ({ page, request }) => {
  await giveRecitation(page, { seconds: 1 });
  await openReader(page, request, 'listen');
  await logRecited(page);
  const actions = page.getByRole('group', { name: /Aal-Imran · Verse/ });

  await verse(page, '3:8').click();
  await actions.getByRole('button', { name: /^Play/ }).click();
  // 3:9 is the last verse on page 50.
  await expect(page).toHaveURL(/page=51/);
  await expect(actions).toContainText('Verse 10');
  await actions.getByRole('button', { name: /^Pause/ }).click();
  await expect(page.locator('.is-playing')).toHaveCount(0);
  expect((await recited(page)).slice(0, 3)).toEqual(['3:8', '3:9', '3:10']);

  // Paused, it stays where it is, and goes on from there.
  const [last] = (await recited(page)).slice(-1);
  await actions.getByRole('button', { name: /^Play/ }).click();
  await expect(page.locator(`[data-verse-key="${last}"].is-playing`)).not.toHaveCount(0);
});

test('a passage is said as often as it was asked for, and then it is over', async ({ page, request }) => {
  await giveRecitation(page, { seconds: 0.5 });
  await openReader(page, request, 'passage');

  // A phone has the settings beside the recitation, so there has to be one.
  await listen(page);
  await page.getByRole('button', { name: 'Pause the recitation' }).click();
  await page.getByRole('button', { name: 'Recitation settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Recitation settings' });
  await settings.getByRole('button', { name: 'Passage', exact: true }).click();
  await settings.getByLabel('From: verse').selectOption('2');
  await settings.getByLabel('To: verse').selectOption('3');
  await settings.getByRole('group', { name: 'Whole passage' }).getByRole('button', { name: '×2' }).click();
  await logRecited(page);
  await settings.getByRole('button', { name: 'Play passage' }).click();

  await expect.poll(() => recited(page)).toEqual(['3:2', '3:3', '3:2', '3:3']);
  await expect(page.locator('.is-playing')).toHaveCount(0);
  await expect(page).toHaveURL(/page=50/);
});

test('a recitation that cannot be reached says so, and Retry plays it once it can be', async ({ page, request }) => {
  await openReader(page, request, 'no-audio');
  await listen(page);
  const failure = page.getByRole('alert').filter({ hasText: 'Couldn’t play the recitation' });
  await expect(failure).toBeVisible({ timeout: 30_000 });

  await giveRecitation(page, { seconds: 2 });
  await failure.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('[data-verse-key="3:1"].is-playing')).not.toHaveCount(0);
  await expect(failure).toHaveCount(0);
});
