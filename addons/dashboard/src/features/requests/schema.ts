import { z } from 'zod';
import { safeText } from '@/shared/schemas';
import { toIsoDate } from '@/shared/utils/dateInput';
import { CATEGORIES, DEPARTMENTS, PRIORITIES } from './types';

const requiredText = (max: number) =>
  safeText(max).refine((value) => value.length > 0, 'Required.');

// One schema per step. The form checks only the step on screen.

export const detailsSchema = z
  .object({
    title: requiredText(100),
    category: z.enum(CATEGORIES, 'Choose a category.'),
    otherCategory: safeText(100),
    department: z.enum(DEPARTMENTS, 'Choose a department.'),
    priority: z.enum(PRIORITIES, 'Choose a priority.'),
    neededBy: z.iso
      .date({ error: 'Choose a date.', abort: true })
      .refine((value) => value >= toIsoDate(new Date()), 'Choose today or later.'),
    reason: safeText(500),
  })
  // A rule across fields: put it on the step that shows them.
  .refine((value) => value.category !== 'Other' || value.otherCategory.length > 0, {
    path: ['otherCategory'],
    message: 'Describe the category.',
    // Also run it when other fields are wrong, so every error shows at once.
    when: () => true,
  });

export const itemsSchema = z.object({
  items: z
    .array(
      z.object({
        name: requiredText(100),
        quantity: z
          .int('Enter a whole number.')
          .min(1, 'Must be at least 1.')
          .max(10_000, 'Must be 10,000 or less.'),
        unitPrice: z
          .number('Enter a price.')
          .min(0, 'Cannot be negative.')
          .max(1_000_000, 'Must be 1,000,000 or less.'),
      }),
    )
    .min(1, 'Add at least one item.')
    .max(50, 'Add 50 items or fewer.'),
});

/** The whole request, as it must be when it is submitted. */
export const requestSchema = detailsSchema.and(itemsSchema);
