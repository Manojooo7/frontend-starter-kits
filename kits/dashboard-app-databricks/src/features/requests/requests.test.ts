import { addDays } from 'date-fns';
import { describe, expect, test } from 'vitest';
import { toIsoDate } from '@/shared/utils/dateInput';
import { EMPTY_DRAFT, itemTotal, requestTotal } from './draft';
import { detailsSchema, itemsSchema } from './schema';
import { firstOpenStep, STEPS } from './steps';
import type { RequestDraft } from './types';

const finished: RequestDraft = {
  title: 'Laptops',
  category: 'Hardware',
  otherCategory: '',
  department: 'Finance',
  priority: 'Normal',
  neededBy: toIsoDate(addDays(new Date(), 7)),
  reason: '',
  items: [{ name: 'Laptop', quantity: 2, unitPrice: 0.1 }],
};
const messages = (schema: typeof detailsSchema | typeof itemsSchema, value: RequestDraft) =>
  Object.fromEntries(
    (schema.safeParse(value).error?.issues ?? []).map((issue) => [
      issue.path.join('.'),
      issue.message,
    ]),
  );

describe('steps', () => {
  test('opens the first step that is not finished', () => {
    expect(firstOpenStep(EMPTY_DRAFT)).toBe(0);
    expect(firstOpenStep({ ...finished, items: [] })).toBe(1);
    expect(firstOpenStep(finished)).toBe(STEPS.length - 1);
  });

  test('every step reports what is missing, in words', () => {
    expect(messages(detailsSchema, EMPTY_DRAFT)).toEqual({
      title: 'Required.',
      category: 'Choose a category.',
      department: 'Choose a department.',
      neededBy: 'Choose a date.',
    });
    const items = [{ name: '', quantity: null, unitPrice: null }];
    expect(messages(itemsSchema, { ...finished, items })).toEqual({
      'items.0.name': 'Required.',
      'items.0.quantity': 'Enter a whole number.',
      'items.0.unitPrice': 'Enter a price.',
    });
  });

  test('asks to describe the category only for "Other", together with other errors', () => {
    expect(messages(detailsSchema, { ...finished, title: '', category: 'Other' })).toEqual({
      title: 'Required.',
      otherCategory: 'Describe the category.',
    });
  });

  test('refuses a date that has passed', () => {
    const neededBy = toIsoDate(addDays(new Date(), -1));
    expect(messages(detailsSchema, { ...finished, neededBy })).toEqual({
      neededBy: 'Choose today or later.',
    });
  });
});

test('totals are exact to the cent, and an empty field counts as 0', () => {
  const item = { name: 'Pen', quantity: 3, unitPrice: 0.1 };
  expect(String(itemTotal(item))).toBe('0.3');
  expect(String(requestTotal([item, { ...item, unitPrice: 0.2 }]))).toBe('0.9');
  expect(requestTotal([{ ...item, unitPrice: null }])).toBe(0);
});
