import { expect, test } from '@playwright/test';

test('an admin can find and add a user', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await page.getByRole('link', { name: 'Users' }).click();
  await expect(page.getByText('1–10 of 12')).toBeVisible();

  await page.getByRole('button', { name: 'Add user' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add user' }).click();
  await expect(dialog.getByRole('alert').first()).toBeVisible();

  await dialog.getByLabel('Name').fill('Nora Quinn');
  await dialog.getByLabel('Email').fill('nora.quinn@example.com');
  await dialog.getByRole('button', { name: 'Add user' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('searchbox', { name: 'Search users' }).fill('nora');
  await expect(page.getByRole('cell', { name: 'Nora Quinn' })).toBeVisible();
});

test('an API error is shown and the form stays open', async ({ page }) => {
  await page.goto('/users');
  await page.getByRole('button', { name: 'Add user' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Amara Again');
  await dialog.getByLabel('Email').fill('amara.okafor@example.com');
  await dialog.getByRole('button', { name: 'Add user' }).click();

  await expect(page.getByText('Someone with this email already exists.')).toBeVisible();
  await expect(dialog.getByLabel('Name')).toHaveValue('Amara Again');
});

test('signing out returns to the sign-in page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Account/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: /^Account/ })).toBeVisible();
});

test('an unknown address shows the not-found page', async ({ page }) => {
  await page.goto('/nope');
  await expect(page.getByRole('heading', { name: '404' })).toBeVisible();
});
