// What Settings does to the account itself: a new password, starting over, and how it looks.
// (Deleting it is delete-account.spec.js.)
import { test, expect, API, countsFor, createAccount, signIn } from './support/test.js';

test('a new password keeps this session signed in and ends the others', async ({ page, request }) => {
  const account = await createAccount(request, { label: 'password', onboard: { dailyNewPages: 1 } });
  const elsewhere = () => request.get(`${API}/auth/me`, { headers: { Authorization: `Bearer ${account.token}` } });
  expect((await elsewhere()).status()).toBe(200);

  await signIn(page, account);
  await page.goto('/settings?tab=profile');
  await page.getByRole('button', { name: 'Change password' }).click();
  const [current, next, again] = ['Current password', 'New password', 'Confirm password']
    .map((label) => page.getByLabel(label, { exact: true }));
  await current.fill('not-my-password');
  await next.fill('a-better-one-2');
  await again.fill('a-better-one-2');
  await page.keyboard.press('Enter');
  await expect(current).toHaveAttribute('aria-invalid', 'true');
  await expect(current).toBeFocused();

  await current.fill(account.password);
  await page.keyboard.press('Enter');
  await expect(page.getByText('Password changed. Your other devices were signed out.')).toBeVisible();
  expect((await elsewhere()).status()).toBe(401);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Change password' })).toBeVisible();

  const signInWith = (password) => request.post(`${API}/auth/login`, { data: { email: account.email, password } });
  expect((await signInWith(account.password)).status()).toBe(401);
  expect((await signInWith('a-better-one-2')).status()).toBe(200);
});

test('starting over clears the progress and nothing else', async ({ page, request }) => {
  const account = await createAccount(request, { label: 'reset', onboard: { memorizedPages: [1, 2, 3], dailyNewPages: 1 } });
  const kept = await request.post(`${API}/bookmarks`, {
    headers: { Authorization: `Bearer ${account.token}` }, data: { pageNumber: 2, label: 'Friday' },
  });
  expect(kept.ok()).toBe(true);
  await signIn(page, account);
  await page.goto('/settings?tab=profile');

  // Asked first, and Escape is a no.
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  const question = page.getByRole('alertdialog', { name: 'Reset your progress?' });
  await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(question).toHaveCount(0);
  expect(await countsFor(request, account.id)).toMatchObject({ UserProgress: 3 });

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await question.getByRole('button', { name: 'Reset progress' }).click();
  await expect(page.getByText('Progress reset')).toBeVisible();
  expect(await countsFor(request, account.id)).toMatchObject({ User: 1, UserProgress: 0, Bookmark: 1 });
});

test('the dark theme is on at once, and still there after a reload', async ({ page, request }) => {
  await signIn(page, await createAccount(request, { label: 'theme', onboard: { dailyNewPages: 1 } }));
  await page.goto('/settings?tab=appearance');
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark' }).click();
  await expect.poll(isDark).toBe(true);
  await page.reload();
  await expect.poll(isDark).toBe(true);
  await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Light' }).click();
  await expect.poll(isDark).toBe(false);
});
