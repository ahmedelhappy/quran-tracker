// The commentary beside the page. Its text is made up here: the books are on other servers.
import { test, expect } from './support/test.js';
import { openReader, verse } from './support/reader.js';

const FIRST = 294; // 3:1, counted through the whole Quran
const COMMENTARY = /^https:\/\/api\.alquran\.cloud\/v1\/page\/\d+\/ar\.muyassar$/;
const giveCommentary = (page) => page.route(COMMENTARY, (route) => route.fulfill({
  headers: { 'access-control-allow-origin': '*' },
  json: { data: { ayahs: Array.from({ length: 20 }, (_, i) => ({ number: FIRST + i, text: `On verse ${i + 1}` })) } },
}));

test('the tafsir opens on the picked verse, goes from verse to verse, and over the page break', async ({ page, request }) => {
  await giveCommentary(page);
  await openReader(page, request, 'tafsir');
  await verse(page, '3:8').click();
  await page.getByRole('group', { name: /Verse 8/ }).getByRole('button', { name: /Tafsir/ }).click();

  const panel = page.getByRole('dialog', { name: 'Tafsir' });
  await expect(panel.getByText('On verse 8')).toBeVisible();
  await panel.getByRole('button', { name: 'Next verse' }).click();
  await expect(panel.getByText('On verse 9')).toBeVisible();
  await panel.getByRole('button', { name: 'Next verse' }).click(); // 3:10 is on the next page
  await expect(panel.getByText('On verse 10')).toBeVisible();
  await expect(page).toHaveURL(/page=51/);

  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toHaveCount(0);
});

test('a commentary that cannot be reached says so, and Retry reads it', async ({ page, request }) => {
  await openReader(page, request, 'tafsir-offline');
  await verse(page, '3:2').click();
  await page.getByRole('group', { name: /Verse 2/ }).getByRole('button', { name: /Tafsir/ }).click();
  const panel = page.getByRole('dialog', { name: 'Tafsir' });
  await expect(panel.getByRole('button', { name: 'Retry' })).toBeVisible();
  await giveCommentary(page);
  await panel.getByRole('button', { name: 'Retry' }).click();
  await expect(panel.getByText('On verse 2')).toBeVisible();
});
