import { expect, test, type Page } from '@playwright/test';

async function ask(page: Page, text: string) {
  const box = page.getByRole('textbox', { name: 'Message' });
  await box.fill(text);
  await box.press('Enter');
}

const openSidebar = (page: Page) => page.getByRole('button', { name: 'Expand sidebar' }).click();

test('a new chat streams an answer, asks with a form and is kept in the history', async ({
  page,
}) => {
  await page.goto('/');
  await openSidebar(page);
  await page.getByRole('button', { name: 'Compare the last three months' }).click();
  await expect(page).toHaveURL(/\/chat\/.+/);

  await expect(page.getByRole('button', { name: /query_sales Completed/ })).toBeVisible();
  await expect(page.getByRole('cell', { name: '135' })).toBeVisible();

  await page.getByRole('radio', { name: 'Chart' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('You said:')).toBeVisible();
  await expect(page.getByText('Format: Chart').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sent' })).toBeDisabled();

  await page.getByRole('link', { name: /^Summarise/ }).click();
  await expect(page.getByText('three steps')).toBeVisible();
  await page.getByRole('link', { name: /^Compare/ }).click();
  await expect(page.getByRole('cell', { name: '135' })).toBeVisible();

  await page.getByRole('button', { name: 'New chat' }).click();
  await expect(page.getByRole('heading', { name: 'What would you like to know?' })).toBeVisible();
});

test('an answer keeps arriving while another chat is open', async ({ page }) => {
  await page.goto('/chat');
  await openSidebar(page);
  await ask(page, 'Write a long answer');
  await expect(page.getByText('This paragraph').first()).toBeVisible();
  await page.getByRole('link', { name: /^Summarise/ }).click();
  await expect(page.getByText('three steps')).toBeVisible();
  await page.getByRole('link', { name: /^Write/ }).click();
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

test('a question can be edited and an answer rated', async ({ page }) => {
  await page.goto('/chat/mock-1');
  await page.getByTestId('message-user').hover();
  await page.getByRole('button', { name: 'Edit' }).click();
  await page.getByRole('textbox', { name: 'Edit message' }).fill('Shorter, please');
  await page.getByTestId('message-user').getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('You said:')).toBeVisible();
  await expect(page.getByText('three steps')).toBeHidden();

  const up = page.getByRole('button', { name: 'Thumbs up' });
  await up.click();
  await expect(up).toHaveAttribute('aria-pressed', 'true');
});

test('a chat can be deleted', async ({ page }) => {
  await page.goto('/chat/mock-2');
  await openSidebar(page);
  await expect(page.getByText('We are glad you are here.')).toBeVisible();
  await page.getByRole('button', { name: 'More options for Draft a welcome email' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/chat$/);
  await expect(page.getByRole('link', { name: /^Draft/ })).toBeHidden();
});

test('phones get the sidebar in a drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/chat');
  await page.getByRole('button', { name: 'Toggle Sidebar' }).click();
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /^Summarise/ })
    .click();
  await expect(page.getByText('three steps')).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});
