// From databricks/app-templates, changed for this kit. License: ../LICENSE (Databricks use only).
import { isToolUIPart, type DynamicToolUIPart, type ToolUIPart } from 'ai';
import type { ChatMessage } from '../../types';

export type ChatPart = ChatMessage['parts'][number];

export type RenderBlock =
  | { kind: 'segment'; parts: ChatPart[]; index: number }
  | { kind: 'tool-group'; tools: (ToolUIPart | DynamicToolUIPart)[]; startIndex: number };

/** Puts tool steps that follow each other in one group. */
export function groupConsecutiveToolSegments(segments: ChatPart[][]): RenderBlock[] {
  const blocks: RenderBlock[] = [];
  for (const [index, parts] of segments.entries()) {
    const [part] = parts;
    const last = blocks.at(-1);
    // Marks where the agent called the model again; nothing to show.
    if (!part || part.type === 'step-start') continue;
    if (!isToolUIPart(part)) blocks.push({ kind: 'segment', parts, index });
    else if (last?.kind === 'tool-group') last.tools.push(part);
    else blocks.push({ kind: 'tool-group', tools: [part], startIndex: index });
  }
  return blocks;
}
