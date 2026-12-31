export const CATEGORIES = ['Hardware', 'Software', 'Services', 'Travel', 'Other'] as const;
export const DEPARTMENTS = ['Engineering', 'Finance', 'Marketing', 'Operations', 'People'] as const;
export const PRIORITIES = ['Low', 'Normal', 'High'] as const;

export type RequestStatus = 'draft' | 'submitted' | 'approved' | 'rejected';

export interface RequestItem {
  name: string;
  /** Null while the field is empty. */
  quantity: number | null;
  unitPrice: number | null;
}

/** What the form edits. A draft may be incomplete, so any text can be ''. */
export interface RequestDraft {
  title: string;
  category: string;
  /** Only used when the category is "Other". */
  otherCategory: string;
  department: string;
  priority: string;
  /** yyyy-MM-dd */
  neededBy: string;
  reason: string;
  items: RequestItem[];
}

/** One line of the list. */
export interface RequestRow {
  id: string;
  number: string;
  title: string;
  department: string;
  priority: string;
  status: RequestStatus;
  requestedBy: string;
  total: number;
  updatedAt: string;
  submittedAt: string | null;
  decidedAt: string | null;
}

export type RequestRecord = RequestRow & RequestDraft;
