// Working on a page: reciting it from memory, and marking the verses that are known. (Testing
// yourself on a phone is in reader.spec.js: there it lives in a sheet.)
import { test, expect } from './support/test.js';
import { isPhone, openReader, verse } from './support/reader.js';

test('on a computer a page is hidden, uncovered verse by verse, and shown again', async ({ page, request }, testInfo) => {
  test.skip(isPhone(testInfo), 'a phone has it in a sheet');
  await openReader(page, request, 'self-test');
  const hidden = (key) => page.locator(`[data-verse-key="${key}"] .mushaf-concealed`);
  const style = page.locator('aside').getByRole('group', { name: 'Test yourself' });

  await style.getByRole('button', { name: 'Hide', exact: true }).click();
  await expect(hidden('3:1')).not.toHaveCount(0);
  await expect(hidden('3:9')).not.toHaveCount(0);

  // A tap shows the page up to the end of that verse, and one more covers it from there on.
  await verse(page, '3:2').click();
  await expect(hidden('3:1')).toHaveCount(0);
  await expect(hidden('3:2')).toHaveCount(0);
  await expect(hidden('3:3')).not.toHaveCount(0);
  await page.mouse.move(5, 400); // the pointer uncovers the word it is on, too
  await verse(page, '3:2').click();
  await expect(page.getByRole('group', { name: /Aal-Imran · Verse 2/ })).toBeVisible();

  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(page.locator('.mushaf-concealed')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hide all' }).click();
  await expect(hidden('3:1')).not.toHaveCount(0);
  await page.getByRole('button', { name: 'Stop the test' }).click();
  await expect(page.locator('.mushaf-concealed')).toHaveCount(0);
});

test('verses known by heart make part of a page, and the button under it finishes the page', async ({ page, request }, testInfo) => {
  await openReader(page, request, 'mark-verses');
  const mark = page.getByRole('button', { name: /memorized Page 50/i });
  if (isPhone(testInfo)) await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await page.getByRole('button', { name: 'Mark verses as memorized' }).click();
  await expect(page.getByText('Tap the first verse')).toBeVisible();
  await verse(page, '3:1').click();
  await expect(page.getByText('Now tap the last verse')).toBeVisible();
  await verse(page, '3:4').click();
  await expect(page.getByText('Verses marked memorized')).toBeVisible();
  await expect(mark).toContainText(/^\d+% memorized/);

  await mark.click();
  await expect(mark).toContainText(/^Memorized/);
});
