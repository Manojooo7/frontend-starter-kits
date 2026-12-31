import { z } from 'zod';

/** The tool the agent can call to ask with radio buttons instead of text. */
export const CHOICES_TOOL = 'show_choices';

// A model writes this, so nothing about its shape can be taken for granted.
const groupSchema = z.object({
  label: z.string().min(1),
  options: z
    .array(z.string().min(1))
    .min(1)
    .transform((options) => [...new Set(options)]),
  default: z.string().nullish(),
  /** Picking this option also shows a small text box, e.g. for episode numbers. */
  textWhen: z.string().nullish(),
  textPlaceholder: z.string().nullish(),
});
const choicesSchema = z.object({
  groups: z.array(groupSchema).min(1),
  submit: z.string().nullish(),
});

export type ChoiceGroup = z.infer<typeof groupSchema>;
export type Choices = z.infer<typeof choicesSchema>;

/** The choices to show, or null when the input can't be drawn as a form. */
export const parseChoices = (input: unknown): Choices | null =>
  choicesSchema.safeParse(input).data ?? null;

const START = '[[choices:';

/** True once a reply has started its choices line, complete or not. */
export const hasChoices = (reply: string) => reply.includes(START);

/**
 * An agent without tools can ask with a line in its reply instead:
 *
 *   [[choices: {"groups":[{"label":"Format","options":["Table","Chart"]}]}]]
 *
 * This takes that line out of the text. While it is still arriving it is
 * hidden, so nobody sees raw code.
 */
export function extractChoices(reply: string): { text: string; choices: Choices | null } {
  const start = reply.indexOf(START);
  if (start === -1) return { text: reply, choices: null };
  const before = reply.slice(0, start);
  const first = reply.indexOf(']]', start);
  if (first === -1) return { text: before.trimEnd(), choices: null };

  // A label may contain "]]" too, so take the first one after which the JSON is complete.
  for (let end = first; end !== -1; end = reply.indexOf(']]', end + 1)) {
    try {
      const input: unknown = JSON.parse(reply.slice(start + START.length, end));
      return { text: (before + reply.slice(end + 2)).trim(), choices: parseChoices(input) };
    } catch {
      // Not complete yet: try the next "]]".
    }
  }
  return { text: (before + reply.slice(first + 2)).trim(), choices: null };
}
