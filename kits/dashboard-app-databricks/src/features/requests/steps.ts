import type { ComponentType } from 'react';
import type { z } from 'zod';
import { DetailsStep } from './components/DetailsStep';
import { ItemsStep } from './components/ItemsStep';
import { ReviewStep } from './components/ReviewStep';
import { detailsSchema, itemsSchema, requestSchema } from './schema';
import type { RequestDraft } from './types';

interface FormStep {
  /** Shown in the address, as ?step=items. */
  id: string;
  title: string;
  /** What must be right before the user can go on. */
  schema: z.ZodType;
  /** The fields. They reach the form through useFormContext. */
  Fields: ComponentType;
}

/** The steps, in order. Add, remove or reorder them here. */
export const STEPS: readonly FormStep[] = [
  { id: 'details', title: 'Details', schema: detailsSchema, Fields: DetailsStep },
  { id: 'items', title: 'Items', schema: itemsSchema, Fields: ItemsStep },
  { id: 'review', title: 'Review', schema: requestSchema, Fields: ReviewStep },
];

/** The first step that still needs work; the last one when nothing does. */
export function firstOpenStep(draft: RequestDraft) {
  const index = STEPS.findIndex((step) => !step.schema.safeParse(draft).success);
  return index === -1 ? STEPS.length - 1 : index;
}
