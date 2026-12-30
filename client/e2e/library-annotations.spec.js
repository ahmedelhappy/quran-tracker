// Flow 3: what a reader puts on a page. Highlights, notes and ink survive a reload, can be
// undone, and are seen by nobody else.
//
// A click picks a verse and puts its actions in the bar at the bottom; a right-click
// (press-and-hold on touch) brings them up beside it.
import { test, expect, createAccount, signIn } from './support/test.js';
import { isPhone, openReader, verse } from './support/reader.js';

test('a highlight and a note persist across a reload and stay private', async ({ page, request, newIsolatedContext }, testInfo) => {
  await openReader(page, request, 'alice');
  const ayah2 = verse(page, '3:2');

  await ayah2.click({ button: 'right' });
  // A phone's bar has one button for the four colours.
  if (isPhone(testInfo)) await page.getByRole('button', { name: 'Highlight', exact: true }).click();
  await page.getByRole('button', { name: 'Yellow highlight' }).click();
  await expect(page.getByText('Highlight saved')).toBeVisible();

  await ayah2.click({ button: 'right' });
  await page.getByRole('button', { name: 'Add a note' }).click();
  await page.getByPlaceholder('Write a note for this verse…').fill('Pairs with 2:255 — revise together');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Note saved')).toBeVisible();

  await page.reload();
  await expect(ayah2).toBeVisible();
  // Every word of the verse carries the colour, not just the one clicked.
  await expect(page.locator('[data-verse-key="3:2"].is-hl-yellow')).not.toHaveCount(0);
  await expect(page.locator('[data-verse-key="3:1"].is-hl-yellow')).toHaveCount(0);
  await page.getByRole('button', { name: 'This verse has a note. Open it' }).click();
  await expect(page.getByPlaceholder('Write a note for this verse…')).toHaveValue('Pairs with 2:255 — revise together');

  // Someone else, on the same page in a separate browser profile.
  const bob = await createAccount(request, { label: 'bob', onboard: { dailyNewPages: 1 } });
  const bobPage = await (await newIsolatedContext()).newPage();
  await signIn(bobPage, bob);
  await bobPage.goto('/library?page=50');
  await expect(verse(bobPage, '3:2')).toBeVisible();
  await expect(bobPage.locator('.is-hl-yellow')).toHaveCount(0);
  await expect(bobPage.getByRole('button', { name: 'This verse has a note. Open it' })).toHaveCount(0);
});

// M-12: on a wide screen the note sheet sits beside the page, so Escape can be
// pressed from the page as well as from the note. Neither may throw away typing
// that exists nowhere else; the sheet says why and gives the note focus back.
test('Escape keeps an unsaved note, from the note and from the page', async ({ page, request }, testInfo) => {
  test.skip(isPhone(testInfo), 'a phone shows the sheet as a modal: the page cannot take focus');
  await openReader(page, request, 'note-escape');
  const ayah2 = verse(page, '3:2');
  await ayah2.click({ button: 'right' });
  await page.getByRole('button', { name: 'Add a note' }).click();
  const note = page.getByPlaceholder('Write a note for this verse…');
  await expect(note).toBeFocused();
  // Named by its heading, one level under the page's h1 (axe heading-order).
  await expect(page.getByRole('dialog', { name: 'Add a note' }).getByRole('heading', { level: 2, name: 'Add a note' })).toBeVisible();
  await page.keyboard.type('Not saved yet');
  const hint = page.getByRole('dialog').getByRole('status');

  await page.keyboard.press('Escape');
  await expect(note).toHaveValue('Not saved yet');
  await expect(hint).toHaveText('This note isn’t saved. Save it, or close to discard it.');

  // Focus out on the page (a blank strip of it), then Escape from there.
  await page.mouse.click(8, 400);
  await expect(note).not.toBeFocused();
  await page.keyboard.press('Escape');
  await expect(note).toHaveValue('Not saved yet');
  await expect(note).toBeFocused();

  // Once the note is saved there is nothing to lose, and Escape closes it.
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Note saved')).toBeVisible();
  await page.getByRole('button', { name: 'This verse has a note. Open it' }).click();
  await expect(note).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(note).toHaveCount(0);
});

// M-12: closing the sheet over an unsaved note on purpose — its close button,
// or a tap on the backdrop on a phone — discards it, but one Undo brings the
// typing back.
test('closing an unsaved note keeps it one Undo away', async ({ page, request }, testInfo) => {
  await openReader(page, request, 'note-undo');
  await verse(page, '3:2').click({ button: 'right' });
  await page.getByRole('button', { name: 'Add a note' }).click();
  const note = page.getByPlaceholder('Write a note for this verse…');
  await note.fill('Typed, then closed');

  if (isPhone(testInfo)) {
    // The backdrop above the bottom sheet, below the navbar.
    await page.mouse.click(200, 120);
  } else {
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  }
  await expect(note).toHaveCount(0);
  await expect(page.getByText('Unsaved note discarded')).toBeVisible();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(note).toHaveValue('Typed, then closed');
  await expect(note).toBeFocused();
});

test('verses dragged over are highlighted together, and undone and redone together', async ({ page, request }, testInfo) => {
  test.skip(isPhone(testInfo), 'a finger holds first, which cannot be played here');
  await openReader(page, request, 'range');
  const yellow = (key) => page.locator(`[data-verse-key="${key}"].is-hl-yellow`);
  const isYellow = async (...keys) => { for (const key of keys) await expect(yellow(key)).not.toHaveCount(0); };

  await verse(page, '3:2').hover();
  await page.mouse.down();
  await verse(page, '3:4').hover();
  await page.mouse.up();
  const actions = page.getByRole('group', { name: 'Aal-Imran 2–4 · 3 verses' });
  await actions.getByRole('button', { name: 'Yellow highlight' }).click();
  await isYellow('3:2', '3:3', '3:4');
  await expect(yellow('3:5')).toHaveCount(0);

  await page.keyboard.press('Control+z');
  await expect(page.locator('.is-hl-yellow')).toHaveCount(0);
  await page.keyboard.press('Control+Shift+z');
  await isYellow('3:2', '3:3', '3:4');
  await expect(actions.getByRole('button', { name: 'Yellow highlight' })).toBeEnabled(); // it is saved

  await page.reload();
  await isYellow('3:2', '3:3', '3:4');
});

test('what is drawn on a page is undone, redone and still there after a reload', async ({ page, request }) => {
  await openReader(page, request, 'ink');
  const strokes = page.locator('.mushaf-draw-svg path');
  await page.keyboard.press('p');
  const { x, y, width, height } = await page.locator('.mushaf-draw-svg').boundingBox();
  await page.mouse.move(x + width * 0.3, y + height * 0.6);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.6, y + height * 0.65, { steps: 5 });
  await page.mouse.up();
  await expect(strokes).toHaveCount(1);

  await page.keyboard.press('Control+z');
  await expect(strokes).toHaveCount(0);
  const saved = page.waitForResponse('**/api/annotations/drawing');
  await page.keyboard.press('Control+Shift+z');
  await expect(strokes).toHaveCount(1);
  await saved;

  await page.reload();
  await expect(strokes).toHaveCount(1);
});
