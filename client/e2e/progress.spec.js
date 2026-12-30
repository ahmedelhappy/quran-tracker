// Flow 7: the Progress page. Editing what is memorized from its map changes the
// map, the figures above it and what the server holds, and a Juz on the map opens
// in the mushaf. Then the reader joins the leaderboard under a public name.
import { test, expect, API, createAccount, signIn } from './support/test.js';

test('editing from the map updates it, and a Juz opens in the mushaf', async ({ page, request }) => {
  const juz1 = Array.from({ length: 21 }, (_, i) => i + 1);
  const account = await createAccount(request, { label: 'progress', onboard: { memorizedPages: juz1, dailyNewPages: 1 } });
  await signIn(page, account);
  await page.goto('/progress');

  await expect(page.getByRole('link', { name: 'Juz 1, memorized', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Juz 30, not yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();

  const editor = page.getByRole('dialog', { name: 'Memorized pages' });
  // Nothing changed, nothing to save.
  await expect(editor.getByRole('button', { name: 'Save' })).toBeDisabled();
  await editor.getByRole('button', { name: 'Juz 30', exact: true }).click();
  await editor.getByRole('button', { name: 'Juz 1', exact: true }).click();
  await expect(editor.getByRole('button', { name: 'Juz 1, will be removed' })).toBeVisible();
  await editor.getByRole('button', { name: 'Undo changes' }).click();
  await expect(editor.getByRole('button', { name: 'Juz 1', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await editor.getByRole('button', { name: 'Juz 30', exact: true }).click();
  await editor.getByRole('button', { name: 'Save' }).click();

  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Juz 30, memorized' })).toBeVisible();
  await expect(page.getByText('2 of 30')).toBeVisible();
  const all = await request.get(`${API}/progress/all`, { headers: { Authorization: `Bearer ${account.token}` } });
  expect((await all.json()).data.totalMemorized).toBe(44);

  await page.getByRole('link', { name: 'Juz 30, memorized' }).click();
  await expect(page).toHaveURL(/\/library\?page=582$/);
});

test('joining the leaderboard asks for a public name and then shows the reader on it', async ({ page, request }) => {
  const account = await createAccount(request, { label: 'board', onboard: { memorizedPages: [1, 2, 3], dailyNewPages: 1 } });
  await signIn(page, account);
  await page.goto('/leaderboard');

  await page.getByRole('button', { name: 'Join' }).click();
  const name = page.getByLabel('Public name');
  await expect(name).toBeFocused();
  await page.getByRole('button', { name: 'Join' }).click();
  await expect(page.getByText('Use at least 3 characters.')).toBeVisible();
  const publicName = `Reader ${Date.now() % 100000}`;
  await name.fill(publicName);
  await page.getByRole('button', { name: 'Join' }).click();

  const mine = page.getByRole('row').filter({ hasText: publicName });
  await expect(mine).toContainText('You');
  await expect(page.getByLabel('Public name')).toHaveCount(0);
});
