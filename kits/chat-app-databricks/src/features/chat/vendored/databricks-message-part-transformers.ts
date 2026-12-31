// From databricks/app-templates, changed for this kit. License: ./LICENSE (Databricks use only).
import type { ChatMessage } from '../types';
import { createDatabricksMessageCitationMarkdown } from './databricks-message-citation';
import type { TextUIPart } from 'ai';

/** Groups the parts that are drawn as one block: text, and the citations that belong to it. */
export const createMessagePartSegments = (parts: ChatMessage['parts']) => {
  const segments: ChatMessage['parts'][] = [];
  for (const part of parts) {
    const current = segments.at(-1);
    const previous = current?.at(-1);
    const cites =
      part.type === 'source-url' && (previous?.type === 'text' || previous?.type === 'source-url');
    // A <name></name> tag always stands alone.
    const continues =
      part.type === 'text' &&
      current?.[0]?.type === 'text' &&
      !isNamePart(part) &&
      !isNamePart(current[0]);
    if (current && (cites || continues)) current.push(part);
    else segments.push([part]);
  }
  return segments;
};

export const isNamePart = (part: ChatMessage['parts'][number]): part is TextUIPart => {
  return part.type === 'text' && part.text?.startsWith('<name>') && part.text?.endsWith('</name>');
};
export const formatNamePart = (part: ChatMessage['parts'][number]) => {
  if (!isNamePart(part)) return null;
  return part.text?.replace('<name>', '').replace('</name>', '');
};

/**
 * Takes a segment of parts and joins them into a markdown-formatted string.
 * Used to render citations as part of the associated text.
 */
export const joinMessagePartSegments = (parts: ChatMessage['parts']) => {
  return parts.reduce((acc, part) => {
    switch (part.type) {
      case 'text':
        return acc + part.text;
      case 'source-url':
        // Special case for markdown tables
        if (acc.endsWith('|')) {
          // 1. Remove the last pipe
          // 2. Insert the citation markdown
          // 3. Add the pipe back
          return `${acc.slice(0, -1)} ${createDatabricksMessageCitationMarkdown(part)}|`;
        }
        return `${acc} ${createDatabricksMessageCitationMarkdown(part)}`;
      default:
        return acc;
    }
  }, '');
};
