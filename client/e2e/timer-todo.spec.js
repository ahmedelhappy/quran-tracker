// The timer and the to-do list: one of each, shown on the dashboard and in the reader.
import { test, expect, createAccount, signIn } from './support/test.js';
import { isPhone } from './support/reader.js';

test('what is started on the dashboard goes on in the reader, and the other way round', async ({ page, request }, testInfo) => {
  await signIn(page, await createAccount(request, { label: 'timer', onboard: { memorizedPages: [50], dailyNewPages: 1 } }));
  await page.addInitScript(() => localStorage.setItem('lastMushafPage', '50')); // where Library leads
  await page.goto('/dashboard');
  const card = (id, name) => ({ whole: page.getByTestId(id), row: page.getByTestId(id).getByRole('button', { name }).first() });
  const openCard = async ({ row }) => { if (await row.getAttribute('aria-expanded') === 'false') await row.click(); };

  const timer = card('dashboard-timer', /Session timer/);
  await openCard(timer);
  await timer.whole.getByRole('button', { name: 'Stopwatch' }).click();
  await timer.whole.getByRole('button', { name: 'Start' }).click();
  const todo = card('dashboard-todo', /My to-do/);
  await openCard(todo);
  await todo.whole.getByLabel('New to-do item').fill('Revise page 50');
  await page.keyboard.press('Enter');
  await expect(todo.whole.getByRole('checkbox', { name: 'Revise page 50' })).toBeVisible();

  await page.locator('a[href^="/library"]:visible').filter({ hasText: 'Library' }).first().click();
  if (isPhone(testInfo)) await page.getByRole('button', { name: /^\d\d:\d\d Tools$/ }).click(); // with the time on it
  const tools = isPhone(testInfo) ? page.getByRole('dialog', { name: 'Tools' }) : page.locator('aside');
  await tools.getByRole('button', { name: /^Timer/ }).click();
  await tools.getByRole('button', { name: 'Pause', exact: true }).click(); // it was running
  await tools.getByRole('button', { name: /^My to-do/ }).click();
  await tools.getByRole('checkbox', { name: 'Revise page 50' }).check();
  await expect(tools.getByTestId('todo').getByText('All done')).toBeVisible();

  await page.goto('/dashboard');
  await openCard(timer);
  await expect(timer.whole.getByRole('button', { name: 'Resume' })).toBeVisible();
  await openCard(todo);
  await expect(todo.whole.getByRole('checkbox', { name: 'Revise page 50' })).toBeChecked();
  await todo.whole.getByRole('button', { name: 'Clear completed' }).click();
  await expect(todo.whole.getByRole('checkbox')).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(todo.whole.getByRole('checkbox', { name: 'Revise page 50' })).toBeChecked();
});
