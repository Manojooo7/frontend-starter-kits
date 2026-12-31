import { expect, test, type Page } from '@playwright/test';

async function choose(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
}

const nextYear = `${new Date().getFullYear() + 1}-06-15`;

async function fillDetails(page: Page, title: string) {
  await page.getByLabel('Title').fill(title);
  await choose(page, 'Category', 'Hardware');
  await choose(page, 'Department', 'Finance');
  await page.getByLabel('Needed by').fill(nextYear);
}

test('a request goes through every step and shows up in the table', async ({ page }) => {
  await page.goto('/requests');
  await page.getByRole('link', { name: 'New request' }).click();
  // The table has a "Next" button too, so wait until the form has replaced it.
  await expect(page.getByRole('heading', { name: 'New request' })).toBeVisible();

  // Each step must be right before the next one opens.
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Choose a category.')).toBeVisible();
  await expect(page.getByLabel('Title')).toBeFocused();
  await fillDetails(page, 'Standing desks');
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { name: 'Items' })).toBeFocused();
  await page.getByLabel('Item 1', { exact: true }).fill('Desk');
  await page.getByLabel('Quantity').fill('2');
  await page.getByLabel('Unit price').fill('399.5');
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Enter a price.')).toBeVisible();
  await page.getByRole('button', { name: 'Remove item 2' }).click();

  // Going back keeps what was typed.
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByLabel('Title')).toHaveValue('Standing desks');
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByLabel('Unit price')).toHaveValue('399.5');
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('heading', { name: 'Review' })).toBeVisible();
  await expect(page.getByRole('cell', { name: '$799.00' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Submit request' }).click();
  await expect(page.getByRole('heading', { name: 'Standing desks' })).toBeVisible();

  await page.getByRole('link', { name: 'Requests' }).click();
  await page.getByRole('searchbox', { name: 'Search requests' }).fill('standing');
  await expect(page.getByRole('row', { name: /Standing desks.*Submitted/ })).toBeVisible();
});

test('leaving with unsaved changes asks first, and can save a draft', async ({ page }) => {
  await page.goto('/requests/new');
  await page.getByLabel('Title').fill('Half done');
  await page.getByRole('link', { name: 'Requests' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByLabel('Title')).toHaveValue('Half done');

  await page.getByRole('link', { name: 'Requests' }).click();
  await dialog.getByRole('button', { name: 'Save and leave' }).click();
  await page.getByRole('link', { name: 'Half done' }).click();
  await expect(page.getByLabel('Title')).toHaveValue('Half done');

  // Nothing changed since, so nothing to ask.
  await page.getByRole('link', { name: 'Requests' }).click();
  await expect(page.getByRole('heading', { name: 'Requests' })).toBeVisible();
  await page
    .getByRole('row', { name: /Half done/ })
    .getByRole('button')
    .click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('link', { name: 'Half done' })).toBeHidden();
});

test('a step that is not reached yet cannot be opened by its address', async ({ page }) => {
  await page.goto('/requests/new?step=review');
  await expect(page.getByRole('heading', { name: 'Details' })).toBeVisible();
});

test('the dashboard changes period and leads to the filtered table', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Requests per month: show as table' }).click();
  const months = page.getByRole('table', { name: 'Requests per month' }).getByRole('row');
  await expect(months).toHaveCount(7);
  await choose(page, 'Period', 'Last 3 months');
  await expect(months).toHaveCount(4);
  await expect(page).toHaveURL(/months=3/);

  await page.getByRole('link', { name: 'Show them' }).click();
  await expect(page.getByRole('combobox', { name: 'Status' })).toHaveText('Submitted');
  await expect(page.getByRole('row')).toHaveCount(6);
  await choose(page, 'Status', 'Status: all');
  await expect(page).toHaveURL(/\/requests$/);
  await expect(page.getByText('1–10 of 80')).toBeVisible();
});
