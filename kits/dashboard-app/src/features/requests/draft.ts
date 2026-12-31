import type { RequestDraft, RequestItem, RequestRecord } from './types';

export const EMPTY_ITEM: RequestItem = { name: '', quantity: 1, unitPrice: null };

export const EMPTY_DRAFT: RequestDraft = {
  title: '',
  category: '',
  otherCategory: '',
  department: '',
  priority: 'Normal',
  neededBy: '',
  reason: '',
  items: [EMPTY_ITEM],
};

/** Only the fields the form edits, without the id, status and dates. */
export const toDraft = (record: RequestRecord): RequestDraft => ({
  title: record.title,
  category: record.category,
  otherCategory: record.otherCategory,
  department: record.department,
  priority: record.priority,
  neededBy: record.neededBy,
  reason: record.reason,
  items: record.items,
});

// In cents, because adding fractions of a dollar drifts.
export const itemTotal = ({ quantity, unitPrice }: RequestItem) =>
  ((quantity ?? 0) * Math.round((unitPrice ?? 0) * 100)) / 100;

export const requestTotal = (items: RequestItem[]) =>
  Math.round(items.reduce((sum, item) => sum + itemTotal(item) * 100, 0)) / 100;
