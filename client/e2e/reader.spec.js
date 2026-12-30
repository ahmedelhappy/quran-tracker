// The reader itself: its one bar at the bottom, and what a phone and a computer each
// do with it. (Highlights, notes and ink: library-annotations.spec.js; the keyboard:
// keyboard.spec.js; listening, searching, the tafsir and testing yourself have files of
// their own.)
import { test, expect } from './support/test.js';
import { isPhone, openReader, verse } from './support/reader.js';

test('on a phone the page comes first, and finding a page and the tools are sheets', async ({ page, request }, testInfo) => {
  test.skip(!isPhone(testInfo), 'a computer has the panel beside the page');
  await openReader(page, request, 'reader-phone');
  // The whole width of the mushaf is on screen, and nothing scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator('aside')).toHaveCount(0);

  // The page's name in the bar opens the ways to somewhere else.
  await page.getByRole('button', { name: /Aal-Imran · 50/ }).click();
  const goTo = page.getByRole('dialog', { name: 'Go to' });
  await goTo.getByLabel('Page', { exact: true }).fill('51');
  await goTo.getByRole('button', { name: 'Go', exact: true }).click();
  await expect(goTo).toHaveCount(0);
  await expect(page).toHaveURL(/page=51/);
  await page.getByRole('button', { name: 'Previous page' }).click();
  await expect(page).toHaveURL(/page=50/);

  // Testing yourself is in Tools; while it is on, the bar says how to uncover a verse.
  await page.getByRole('button', { name: 'Tools', exact: true }).click();
  await page.getByRole('dialog', { name: 'Tools' }).getByRole('button', { name: 'Hide', exact: true }).click();
  await expect(page.getByText('Tap a verse to show it')).toBeVisible();
  await expect(page.locator('.mushaf-concealed').first()).toBeVisible();
  await verse(page, '3:2').click();
  await expect(verse(page, '3:2')).not.toHaveClass(/mushaf-concealed/);
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(page.locator('.mushaf-concealed')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop the test' }).click();
  await expect(page.getByText('Tap a verse to show it')).toHaveCount(0);
});

test("a verse's actions are in the bar, one set at a time", async ({ page, request }) => {
  await openReader(page, request, 'reader-actions');
  const actions = page.getByRole('group', { name: /Aal-Imran · Verse/ });

  await verse(page, '3:2').click();
  await expect(actions).toHaveCount(1);
  await expect(actions).toContainText('Verse 2');
  await actions.getByRole('button', { name: 'Next verse' }).click();
  await expect(actions).toContainText('Verse 3');
  await expect(page.locator('.mushaf-word[role="button"][data-verse-key="3:3"]')).toHaveAttribute('aria-pressed', 'true');

  // The verse picked again lets go of it, and the bar goes back to the recitation.
  await verse(page, '3:3').click();
  await expect(actions).toHaveCount(0);
});

test('a page is marked memorized, unmarked, and put back with Undo', async ({ page, request }) => {
  await openReader(page, request, 'reader-mark');
  const mark = page.getByRole('button', { name: /memorized Page 50/i });
  await expect(mark).toContainText('Mark memorized');
  await mark.click();
  await expect(mark).toContainText(/^Memorized/);
  await mark.click();
  await expect(mark).toContainText('Mark memorized');
  await page.getByRole('status').getByRole('button', { name: 'Undo' }).click();
  await expect(mark).toContainText(/^Memorized/);
  await page.reload();
  await expect(mark).toContainText(/^Memorized/);
});

test('on a computer the panel, the tafsir and the settings leave the page readable', async ({ page, request }, testInfo) => {
  test.skip(isPhone(testInfo), 'a phone has sheets');
  await openReader(page, request, 'reader-wide');
  const card = page.locator('.mushaf-card');
  // The whole page is above the bar: no text behind a toolbar.
  const fits = async () => {
    const [c, b] = [await card.boundingBox(), await page.locator('[data-tour="lib-audio"]').boundingBox()];
    return c.y + c.height <= b.y + 1;
  };
  expect(await fits()).toBe(true);

  // The tafsir docks beside the page, and the side panel makes room for it.
  await page.getByRole('button', { name: 'Tafsir', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Tafsir' })).toBeVisible();
  await expect(page.locator('aside')).toHaveCount(0);
  expect(await fits()).toBe(true);
  await page.getByRole('dialog', { name: 'Tafsir' }).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('aside')).toHaveCount(1);

  // The recitation's settings open over the bar; Escape puts focus back.
  await page.keyboard.press('Escape');
  const settings = page.getByRole('button', { name: 'Recitation settings' });
  await settings.click();
  const dialog = page.getByRole('dialog', { name: 'Recitation settings' });
  await dialog.getByRole('button', { name: 'Passage', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Play passage' })).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(settings).toBeFocused();
});

test("pressing Library in the menu while reading keeps the reader's place", async ({ page, request }) => {
  await openReader(page, request, 'reader-menu');
  await page.locator('a[href="/library"]:visible').first().click();
  await expect(page).toHaveURL(/\/library\?page=50$/);
  await expect(verse(page, '3:2')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lastMushafPage'))).toBe('50');
});

test("Settings replays the reader's tour", async ({ page, request }) => {
  await openReader(page, request, 'reader-tour');
  await page.goto('/settings?tab=appearance');
  await page.locator('a[href="/library?tour=1"]').click();
  await expect(page.getByRole('dialog', { name: 'Go anywhere' })).toBeVisible();
  await expect(page).toHaveURL(/\/library\?page=50$/); // back on the last page read, the request spent
});

test('drawing that was switched off stays off when a slow save comes in', async ({ page, request }) => {
  await openReader(page, request, 'reader-slow-ink');
  let finishSave;
  await page.route('**/api/annotations/drawing', async (route) => {
    await new Promise((resolve) => { finishSave = resolve; });
    await route.continue();
  });
  const drawing = page.locator('.is-annotating');
  await page.keyboard.press('p');
  // Well below the tools, which hang from the pencil at the top.
  const { x, y, height } = await page.locator('.mushaf-draw-svg').boundingBox();
  await page.mouse.move(x + 100, y + height * 0.6);
  await page.mouse.down();
  await page.mouse.move(x + 180, y + height * 0.65, { steps: 4 });
  await page.mouse.up();

  await page.keyboard.press('ArrowLeft'); // turning saves what was drawn, and that save is slow
  await expect(page).toHaveURL(/page=51/);
  await expect(drawing).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawing).toHaveCount(0);
  await expect.poll(() => typeof finishSave).toBe('function');
  const saved = page.waitForResponse('**/api/annotations/drawing');
  finishSave();
  await saved;
  await page.waitForTimeout(300);
  await expect(drawing).toHaveCount(0);
});

test('the page is zoomed around the pointer, stays so over a turn, and is fitted again', async ({ page, request }, testInfo) => {
  test.skip(isPhone(testInfo), 'a pinch is the phone\'s own');
  await openReader(page, request, 'reader-zoom');
  const canvas = page.locator('.mushaf-canvas');
  const widthOf = async () => (await canvas.boundingBox()).width;
  const fitted = await widthOf();

  const { x, y, width, height } = await canvas.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -240);
  await page.keyboard.up('Control');
  await expect.poll(widthOf).toBeGreaterThan(fitted * 1.1);
  const zoomed = await widthOf();

  await page.keyboard.press('PageDown');
  await expect(verse(page, '3:10')).toBeAttached();
  expect(await widthOf()).toBeCloseTo(zoomed, 0);
  await page.getByTestId('zoom-toggle').click();
  await page.getByRole('button', { name: 'Fit the page' }).click();
  await expect.poll(widthOf).toBeCloseTo(fitted, 0);
});

test('two pages are read side by side, and turned together', async ({ page, request }, testInfo) => {
  test.skip(isPhone(testInfo), 'there is no room for two');
  await openReader(page, request, 'reader-spread');
  await page.locator('aside').getByRole('button', { name: '2 pages' }).click();
  // 49 and 50 are one spread, the odd page on the right.
  await expect(verse(page, '2:283')).toBeVisible();
  await expect(verse(page, '3:2')).toHaveCount(1); // while the page turns, the one it leaves is there too
  const [right, left] = [await verse(page, '2:283').boundingBox(), await verse(page, '3:2').boundingBox()];
  expect(right.x).toBeGreaterThan(left.x);
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/page=51/);
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/page=49/);
  await page.locator('aside').getByRole('button', { name: '1 page' }).click();
  await expect(verse(page, '3:2')).toHaveCount(0);
});
