import type { ColumnFiltersState, Updater } from '@tanstack/react-table';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DataTable } from '@/shared/components/data-table';
import { useUpdateUrlParams } from '@/shared/hooks/useUrlParam';
import { useRequests } from '../hooks';
import { requestColumns } from './columns';

const FILTERS = [
  { columnId: 'status', label: 'Status' },
  { columnId: 'department', label: 'Department' },
  { columnId: 'priority', label: 'Priority' },
];

export function RequestsTable() {
  const { data, isPending, isError, refetch } = useRequests();
  const [searchParams] = useSearchParams();
  const updateUrl = useUpdateUrlParams();

  // The filters live in the URL, so a filtered list can be linked to and bookmarked.
  const columnFilters = useMemo<ColumnFiltersState>(
    () =>
      FILTERS.flatMap(({ columnId }) => {
        const value = searchParams.get(columnId);
        return value ? [{ id: columnId, value }] : [];
      }),
    [searchParams],
  );
  const setColumnFilters = (updater: Updater<ColumnFiltersState>) => {
    const next = typeof updater === 'function' ? updater(columnFilters) : updater;
    updateUrl(
      Object.fromEntries(
        FILTERS.map(({ columnId }) => [
          columnId,
          next.find((filter) => filter.id === columnId)?.value as string | undefined,
        ]),
      ),
    );
  };

  return (
    <DataTable
      columns={requestColumns}
      data={data}
      getRowId={(request) => request.id}
      isLoading={isPending}
      onRetry={isError ? () => void refetch() : undefined}
      searchLabel="Search requests"
      filters={FILTERS}
      columnFilters={columnFilters}
      onColumnFiltersChange={setColumnFilters}
      columnToggle
      emptyMessage="No requests found."
    />
  );
}
