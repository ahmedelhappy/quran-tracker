// A bookmark's whole life: named, gone back to, renamed, removed, and put back.
import { test, expect } from './support/test.js';
import { isPhone, openReader } from './support/reader.js';

test('a bookmark is named, gone back to, renamed, removed and put back', async ({ page, request }, testInfo) => {
  const isOnPhone = isPhone(testInfo);
  await openReader(page, request, 'bookmarks');
  // Beside the page on a computer; on a phone in the sheet behind the page's name.
  const list = isOnPhone ? page.getByRole('dialog', { name: 'Go to' }) : page.locator('aside');
  const openList = async () => { if (isOnPhone) await page.getByRole('button', { name: /Aal-Imran · 5\d/ }).click(); };

  await openList();
  await list.getByRole('button', { name: 'Bookmark page 50' }).click();
  await page.keyboard.type('Friday');
  await page.keyboard.press('Enter');
  const friday = list.getByRole('button', { name: /^Friday/ });
  await expect(friday).toBeVisible();

  // From another page, one press leads back.
  if (isOnPhone) await page.keyboard.press('Escape'); // the sheet still hears it, its form gone
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/page=51/);
  await openList();
  await friday.click();
  await expect(page).toHaveURL(/page=50/);

  await openList();
  await list.getByRole('button', { name: 'Edit', exact: true }).click();
  await list.getByRole('button', { name: 'Rename Friday' }).click();
  await list.getByLabel('New name for Friday').fill('Sunday');
  await page.keyboard.press('Enter');
  const sunday = list.getByRole('button', { name: /^Sunday/ });
  await expect(sunday).toBeVisible();

  await list.getByRole('button', { name: 'Remove Sunday' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Remove bookmark' }).click();
  await expect(sunday).toHaveCount(0);
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(sunday).toBeVisible();

  await page.reload();
  await openList();
  await expect(list.getByRole('button', { name: /^Sunday/ })).toBeVisible();
});
