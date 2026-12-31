import { expect, test } from 'vitest';
import { summarize } from './mocks';

const row = (submittedAt: string | null, status: string, total: number, decidedAt?: string) => ({
  department: 'Finance',
  status,
  total,
  submittedAt,
  decidedAt: decidedAt ?? null,
});

test('counts the period, compares it with the one before and keeps empty months', () => {
  const rows = [
    row('2026-06-10T12:00', 'approved', 100, '2026-06-14T12:00'),
    row('2026-04-10T12:00', 'submitted', 50),
    row('2026-02-10T12:00', 'approved', 30, '2026-02-12T12:00'),
    row(null, 'draft', 999),
  ];

  expect(summarize(rows, 3, new Date('2026-06-20T12:00'))).toEqual({
    waiting: 1,
    current: { submitted: 2, approvedValue: 100, averageDaysToDecide: 4 },
    previous: { submitted: 1, approvedValue: 30, averageDaysToDecide: 2 },
    byMonth: [
      { month: '2026-04', submitted: 1 },
      { month: '2026-05', submitted: 0 },
      { month: '2026-06', submitted: 1 },
    ],
    byDepartment: [{ department: 'Finance', value: 150 }],
  });
});
