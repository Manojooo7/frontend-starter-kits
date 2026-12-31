import { expect, test, type Page } from '@playwright/test';

async function ask(page: Page, text: string) {
  const box = page.getByRole('textbox', { name: 'Message' });
  await box.fill(text);
  await box.press('Enter');
}

test('a new chat streams an answer, asks with a form and is kept in the history', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Compare the last three months' }).click();
  await expect(page).toHaveURL(/\/chat\/.+/);

  await expect(page.getByRole('button', { name: /query_sales Done/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: '135' })).toBeVisible();

  await page.getByRole('radio', { name: 'Chart' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('You said:')).toBeVisible();
  await expect(page.getByText('Format: Chart').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();

  const history = page.getByRole('complementary', { name: 'Chat history' });
  await history.getByRole('button', { name: /^Summarise/ }).click();
  await expect(page.getByText('three steps')).toBeVisible();
  await history.getByRole('button', { name: /^Compare/ }).click();
  await expect(page.getByRole('cell', { name: '135' })).toBeVisible();
});

test('an answer keeps arriving while another chat is open', async ({ page }) => {
  await page.goto('/chat');
  await ask(page, 'Write a long answer');
  await expect(page.getByText('This paragraph').first()).toBeVisible();
  const history = page.getByRole('complementary', { name: 'Chat history' });
  await history.getByRole('button', { name: /^Summarise/ }).click();
  await expect(page.getByText('three steps')).toBeVisible();
  await history.getByRole('button', { name: /^Write/ }).click();
  await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('button', { name: 'Send' })).toBeVisible();
  await expect(page.getByRole('alert')).toBeHidden();
});

test('a cut-off answer offers a retry', async ({ page }) => {
  await page.goto('/chat');
  await ask(page, 'fail');
  await expect(page.getByText('This answer stops halfway')).toBeVisible();
  await expect(page.getByRole('alert').getByRole('button', { name: 'Retry' })).toBeVisible();
});

test('a chat can be deleted', async ({ page }) => {
  await page.goto('/chat/mock-2');
  await expect(page.getByText('We are glad you are here.')).toBeVisible();
  const history = page.getByRole('complementary', { name: 'Chat history' });
  await history.getByRole('button', { name: 'Delete Draft a welcome email' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(history.getByRole('button', { name: /^Draft/ })).toBeHidden();
});

test('phones get the history in a drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/chat');
  await page.getByRole('button', { name: 'Chats' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Summarise/ })
    .click();
  await expect(page.getByText('three steps')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});
