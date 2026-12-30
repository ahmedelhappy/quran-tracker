// Flow 3: in the Library, highlight a verse on page 50 and leave a note on it.
// Both survive a reload, and another account opening the same page sees neither.
import { test, expect, createAccount, signIn } from './support/test.js';

// A verse's first word. A click picks the verse and puts its actions in the bar at
// the bottom; a right-click (press-and-hold on touch) brings them up beside it.
const verse = (page, key) => page.locator(`[data-verse-key="${key}"][data-word-position="1"]`);

test('a highlight and a note persist across a reload and stay private', async ({ page, request, newIsolatedContext }, testInfo) => {
  const alice = await createAccount(request, { label: 'alice', onboard: { dailyNewPages: 1 } });
  await signIn(page, alice);
  await page.goto('/library?page=50');

  const ayah2 = verse(page, '3:2');
  await expect(ayah2).toBeVisible();

  await ayah2.click({ button: 'right' });
  // A phone's bar has one button for the four colours.
  if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: 'Highlight', exact: true }).click();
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
  test.skip(testInfo.project.name === 'mobile', 'a phone shows the sheet as a modal: the page cannot take focus');
  const account = await createAccount(request, { label: 'note-escape', onboard: { dailyNewPages: 1 } });
  await signIn(page, account);
  await page.goto('/library?page=50');

  const ayah2 = verse(page, '3:2');
  await expect(ayah2).toBeVisible();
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
  const account = await createAccount(request, { label: 'note-undo', onboard: { dailyNewPages: 1 } });
  await signIn(page, account);
  await page.goto('/library?page=50');

  const ayah2 = verse(page, '3:2');
  await expect(ayah2).toBeVisible();
  await ayah2.click({ button: 'right' });
  await page.getByRole('button', { name: 'Add a note' }).click();
  const note = page.getByPlaceholder('Write a note for this verse…');
  await note.fill('Typed, then closed');

  if (testInfo.project.name === 'mobile') {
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
