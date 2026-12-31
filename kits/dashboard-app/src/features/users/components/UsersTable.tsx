import { DataTable, dataTableColumns } from '@/shared/components/data-table';
import { Badge } from '@/shared/ui/badge';
import { useUsers } from '../hooks';
import type { UserRecord } from '../types';

const column = dataTableColumns<UserRecord>();
const columns = column.columns([
  column.accessor('name', { header: 'Name' }),
  column.accessor('email', { header: 'Email' }),
  column.accessor('role', {
    header: 'Role',
    cell: ({ getValue }) => <Badge variant="secondary">{getValue()}</Badge>,
  }),
]);

export function UsersTable() {
  const { data, isPending, isError, refetch } = useUsers();

  return (
    <DataTable
      columns={columns}
      data={data}
      getRowId={(user) => user.id}
      isLoading={isPending}
      onRetry={isError ? () => void refetch() : undefined}
      searchLabel="Search users"
      emptyMessage="No users found."
    />
  );
}
