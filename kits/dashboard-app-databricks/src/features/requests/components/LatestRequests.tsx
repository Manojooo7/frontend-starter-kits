import { useMemo } from 'react';
import { DataTable } from '@/shared/components/data-table';
import { useRequests } from '../hooks';
import { latestColumns } from './columns';

const COUNT = 5;

export function LatestRequests() {
  const { data, isPending, isError, refetch } = useRequests();
  const latest = useMemo(
    () => data?.toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, COUNT),
    [data],
  );

  return (
    <DataTable
      columns={latestColumns}
      data={latest}
      getRowId={(request) => request.id}
      isLoading={isPending}
      onRetry={isError ? () => void refetch() : undefined}
      emptyMessage="No requests yet."
    />
  );
}
