// The assistant, with its answers made up here: the model is another company's, and it costs.
import { test, expect, createAccount, signIn } from './support/test.js';

test('a question that failed is asked again, and its answer leads into the app', async ({ page, request }) => {
  await signIn(page, await createAccount(request, { label: 'assistant', onboard: { dailyNewPages: 1 } }));
  const asked = [];
  await page.route('**/api/chat', (route) => {
    asked.push(route.request().postDataJSON().messages);
    const headers = { 'access-control-allow-origin': '*' };
    return asked.length === 1
      ? route.fulfill({ status: 500, headers, json: { success: false, code: 'SERVER_ERROR', message: 'It broke' } })
      : route.fulfill({ headers, json: { success: true, data: { reply: 'Your map is on [the progress page](/progress).' } } });
  });
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Assistant' }).click();
  const chat = page.getByRole('dialog', { name: 'Assistant' });
  await chat.getByPlaceholder('Ask a question…').fill('How far am I?');
  await page.keyboard.press('Enter');

  await expect(chat.getByText('Something went wrong. Try again.')).toBeVisible();
  await chat.getByRole('button', { name: 'Retry' }).click();
  await chat.getByRole('link', { name: 'the progress page' }).click();
  await expect(page).toHaveURL(/\/progress$/);
  // The failure is the app's own words, so it is never sent as part of the conversation.
  expect(asked).toEqual([[{ role: 'user', content: 'How far am I?' }], [{ role: 'user', content: 'How far am I?' }]]);
});
