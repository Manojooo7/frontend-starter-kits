import { z } from 'zod';

/** The tool the agent calls to ask with radio buttons instead of text. */
export const CHOICES_TOOL = 'show_choices';

// A model writes this, so nothing about its shape can be taken for granted.
const choicesSchema = z.object({
  groups: z
    .array(
      z.object({
        label: z.string().min(1),
        options: z.array(z.string().min(1)).min(1),
        default: z.string().optional(),
      }),
    )
    .min(1),
  submit: z.string().optional(),
});

export type Choices = z.infer<typeof choicesSchema>;

/** The choices to show, or null when the input can't be drawn as a form. */
export function parseChoices(input: unknown): Choices | null {
  const result = choicesSchema.safeParse(input);
  if (!result.success) return null;
  const groups = result.data.groups.map((group) => ({
    ...group,
    options: [...new Set(group.options)],
  }));
  return { ...result.data, groups };
}
