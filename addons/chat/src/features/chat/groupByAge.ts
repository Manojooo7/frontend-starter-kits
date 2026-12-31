import { differenceInCalendarDays } from 'date-fns';
import type { ChatSummary } from './types';

const GROUPS = [
  { label: 'Today', maxDays: 0 },
  { label: 'Yesterday', maxDays: 1 },
  { label: 'Last 7 days', maxDays: 7 },
  { label: 'Older', maxDays: Infinity },
];

/** Newest first, under headings. Empty headings are left out. */
export function groupByAge(chats: ChatSummary[], now = new Date()) {
  const sorted = chats.toSorted((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  const labelOf = (chat: ChatSummary) => {
    const days = differenceInCalendarDays(now, new Date(chat.updatedAt));
    return GROUPS.find(({ maxDays }) => days <= maxDays)?.label ?? 'Older';
  };
  return GROUPS.map(({ label }) => ({
    label,
    chats: sorted.filter((chat) => labelOf(chat) === label),
  })).filter((group) => group.chats.length > 0);
}
