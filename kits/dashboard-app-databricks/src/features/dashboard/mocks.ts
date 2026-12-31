import { addMonths, differenceInCalendarDays, format, startOfMonth } from 'date-fns';
import type { MockRoute } from '@/shared/mocks/mockApi';
import type { DashboardSummary, Totals } from './types';

interface Source {
  department: string;
  status: string;
  total: number;
  submittedAt: string | null;
  decidedAt: string | null;
}

const between = (date: string | null, from: Date, to: Date) =>
  date !== null && new Date(date) >= from && new Date(date) < to;

function totals(rows: Source[], from: Date, to: Date): Totals {
  const decided = rows.filter((row) => row.submittedAt && between(row.decidedAt, from, to));
  const days = decided.map((row) =>
    differenceInCalendarDays(new Date(row.decidedAt!), new Date(row.submittedAt!)),
  );
  return {
    submitted: rows.filter((row) => between(row.submittedAt, from, to)).length,
    approvedValue: decided
      .filter((row) => row.status === 'approved')
      .reduce((sum, row) => sum + row.total, 0),
    averageDaysToDecide: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
  };
}

/** Counts over the mock requests, so the dashboard and the table always agree. */
export function summarize(rows: Source[], months: number, now = new Date()): DashboardSummary {
  const end = addMonths(startOfMonth(now), 1);
  const start = addMonths(end, -months);
  const submitted = rows.filter((row) => between(row.submittedAt, start, end));

  const values = new Map<string, number>();
  for (const { department, total } of submitted) {
    values.set(department, (values.get(department) ?? 0) + total);
  }

  return {
    waiting: rows.filter((row) => row.status === 'submitted').length,
    current: totals(rows, start, end),
    previous: totals(rows, addMonths(start, -months), start),
    byMonth: Array.from({ length: months }, (_, index) => {
      const month = addMonths(start, index);
      return {
        month: format(month, 'yyyy-MM'),
        submitted: submitted.filter((row) => between(row.submittedAt, month, addMonths(month, 1)))
          .length,
      };
    }),
    byDepartment: [...values]
      .map(([department, value]) => ({ department, value }))
      .sort((a, b) => b.value - a.value),
  };
}

export const dashboardMocks = (readRows: () => Source[]): MockRoute[] => [
  {
    method: 'get',
    path: '/dashboard/summary',
    handle: ({ query }) => summarize(readRows(), Number(query.months)),
  },
];
