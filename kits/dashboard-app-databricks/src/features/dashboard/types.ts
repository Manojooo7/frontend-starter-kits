export interface Totals {
  submitted: number;
  approvedValue: number;
  /** Null when nothing was decided in the period. */
  averageDaysToDecide: number | null;
}

/** Answer of GET /dashboard/summary. The API does the counting, not the browser. */
export interface DashboardSummary {
  /** Right now, whatever the period. */
  waiting: number;
  current: Totals;
  /** The same number of months just before, to compare with. */
  previous: Totals;
  /** Every month of the period, oldest first, also those with 0. */
  byMonth: { month: string; submitted: number }[];
  /** Largest first. */
  byDepartment: { department: string; value: number }[];
}
