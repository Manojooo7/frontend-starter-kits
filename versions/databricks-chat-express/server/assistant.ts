/**
 * What the assistant is told and what it can do, when the endpoint is a plain model.
 * An agent brings its own instructions and tools, so none of this is used then.
 */
import { tool, type ToolSet } from 'ai';
import { z } from 'zod';
import type { User } from './auth.ts';

export const INSTRUCTIONS = `You are a helpful assistant inside a company's app.
Answer briefly, in Markdown. Say so when you don't know something.
When the user has to choose between a few options, call show_choices instead of listing them.`;

/** The most times the model may call tools before it has to answer. */
export const MAX_STEPS = 10;

/**
 * The model decides when to call a tool and with what, and can be talked into asking for
 * anything. Check in `execute` what this user may see.
 */
export const toolsFor = (_user: User): ToolSet => ({
  // The chat screen draws this one as a form. Its answer comes back as a normal message.
  show_choices: tool({
    description: 'Shows the user a form with one or more choices. End your answer after this.',
    inputSchema: z.object({
      groups: z
        .array(
          z.object({
            label: z.string(),
            options: z.array(z.string()).min(2),
            default: z.string().optional(),
          }),
        )
        .min(1),
      submit: z.string().optional().describe('The text on the button'),
    }),
    execute: () => 'The form is on the screen. Wait for the answer.',
  }),
});
