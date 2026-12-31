import { expect, test } from '@playwright/test';

test('a chat can be shared by link and made private again', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/chat');
  await page.getByRole('button', { name: 'Expand sidebar' }).click();

  const openMenu = async () => {
    await page.getByRole('button', { name: /^More options for Summarise/ }).click();
    await page.getByRole('menuitem', { name: 'Share' }).click();
  };
  await openMenu();
  await page.getByRole('menuitem', { name: 'Anyone with the link' }).click();
  await expect(page.getByText(/Link copied/)).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/chat/mock-1');

  await openMenu();
  await expect(page.getByRole('menuitem', { name: 'Anyone with the link' })).toHaveAttribute(
    'aria-current',
    'true',
  );
  await page.getByRole('menuitem', { name: 'Private' }).click();
  await expect(page.getByText('Only you can open this chat now.')).toBeVisible();
});
