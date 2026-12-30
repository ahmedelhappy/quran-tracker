// Finding words and verses in the Quran. The words come from the app's own index
// (public/data/search-index.json), so nothing here depends on another server.
import { test, expect } from './support/test.js';
import { openReader, verse } from './support/reader.js';

const openSearch = async (page) => {
  await page.keyboard.press('/');
  const box = page.getByRole('dialog', { name: 'Search the Quran' });
  await expect(box.getByRole('combobox')).toBeFocused();
  return box;
};

test('a word is found, stepped through from place to place, and left again', async ({ page, request }) => {
  await openReader(page, request, 'search-word');
  const box = await openSearch(page);
  await page.keyboard.type('التوراه'); // without its vowels, and spelled as it is often typed
  await box.getByRole('option', { name: /^Aal-Imran 3 / }).click();

  // The first place is on this page: 3:3. The bar says how many there are, and steps through them.
  await expect(box).toHaveCount(0);
  const [bar, position] = [page.getByTestId('search-find-bar'), page.getByTestId('search-position')];
  await expect(position).toHaveText(/^1 \/ \d+$/);
  await expect(page.locator('[data-verse-key="3:3"].is-search-current')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(position).toHaveText(/^2 \//);
  await expect(page).toHaveURL(/page=56/); // 3:50
  await page.keyboard.press('Shift+Enter');
  await expect(position).toHaveText(/^1 \//);
  await expect(page).toHaveURL(/page=50/);

  await bar.getByRole('button', { name: 'Done' }).click();
  await expect(bar).toHaveCount(0);
  await expect(page.locator('.is-search-hit, .is-search-current')).toHaveCount(0);
});

test('a reference goes to its verse', async ({ page, request }) => {
  await openReader(page, request, 'search-verse');
  const box = await openSearch(page);
  await page.keyboard.type('3:12');
  await expect(box.getByRole('option').first()).toContainText('verse 12');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/page=51/);
  await expect(page.locator('.mushaf-word[role="button"][data-verse-key="3:12"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(verse(page, '3:12')).toBeInViewport();
});
