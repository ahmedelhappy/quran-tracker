// Flow 2: completing a review starts the streak on the dashboard, and undoing
// it takes the streak back to where it was — on screen and on the server.
import { test, expect, API, createAccount, signIn, clearOfUtcMidnight } from './support/test.js';

// One row of today's plan. Its round check is a button named after what pressing
// it does: "Mark as complete: Page N", then "Undo: Page N".
const taskRow = (page, pageNumber) => page.locator(`[data-testid="task-row"][data-page="${pageNumber}"]`);

test('complete a review, see the streak start, undo it and see it go back', async ({ page, request }, testInfo) => {
  // A completion and its undo must fall on the same day, or the undo is refused.
  await clearOfUtcMidnight(testInfo);
  // Juz 30 known and every day a working day: today has reviews from it.
  const pages = Array.from({ length: 23 }, (_, i) => 582 + i);
  const account = await createAccount(request, {
    label: 'streak',
    onboard: { memorizedPages: pages, dailyNewPages: 1 },
    profile: { offDays: [] },
  });
  await signIn(page, account);
  await page.goto('/dashboard');

  const chip = page.locator('[data-tour="streak"]');
  await expect(chip).toContainText('Start your streak today');

  // The first review on today's list.
  const first = page.getByText(/^Page (58[2-9]|59\d|60[0-4])$/).first();
  await expect(first).toBeVisible();
  const pageNumber = Number((await first.textContent()).replace('Page ', ''));
  const row = taskRow(page, pageNumber);

  await row.getByRole('button', { name: 'Mark as complete' }).click();
  await expect(row.getByText('Done', { exact: true })).toBeVisible();
  await expect(chip).toContainText('1 day streak');

  const streakOnServer = async () => {
    const res = await request.get(`${API}/auth/me`, { headers: { Authorization: `Bearer ${account.token}` } });
    return (await res.json()).data.currentStreak;
  };
  expect(await streakOnServer()).toBe(1);

  await row.getByRole('button', { name: 'Undo' }).click();
  await expect(row.getByRole('button', { name: 'Mark as complete' })).toBeVisible();
  await expect(chip).toContainText('Start your streak today');
  expect(await streakOnServer()).toBe(0);
});

// "Mark all" records every review left in one go, says so once, and one Undo
// takes the lot back.
test('mark every review done at once, then undo them together', async ({ page, request }, testInfo) => {
  await clearOfUtcMidnight(testInfo);
  const pages = Array.from({ length: 23 }, (_, i) => 582 + i);
  const account = await createAccount(request, {
    label: 'mark-all',
    onboard: { memorizedPages: pages, dailyNewPages: 1 },
    profile: { offDays: [] },
  });
  await signIn(page, account);
  await page.goto('/dashboard');

  const progress = page.getByRole('status').filter({ hasText: / of \d+ done/ });
  await expect(progress).toHaveText(/^0 of (\d+) done$/);
  const total = Number((await progress.textContent()).match(/of (\d+)/)[1]);

  await page.getByRole('button', { name: 'Mark all' }).click();
  // One new page is still to do; every review is done.
  await expect(progress).toHaveText(`${total - 1} of ${total} done`);
  const toast = page.getByText(`${total - 1} pages marked as reviewed`);
  await expect(toast).toHaveCount(1);

  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(progress).toHaveText(`0 of ${total} done`);
});
