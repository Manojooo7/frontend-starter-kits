import { Link } from 'react-router-dom';
import { dataTableColumns } from '@/shared/components/data-table';
import { formatDay, formatMoney } from '@/shared/utils/format';
import { STATUS_LABELS } from '../status';
import { PRIORITIES, type RequestRow } from '../types';
import { DeleteDraftButton } from './DeleteDraftButton';
import { StatusBadge } from './StatusBadge';

const column = dataTableColumns<RequestRow>();
const priorityRank = (row: RequestRow) =>
  PRIORITIES.findIndex((priority) => priority === row.priority);

const number = column.accessor('number', { header: 'Number' });
const title = column.accessor((row) => row.title || 'Untitled request', {
  id: 'title',
  header: 'Title',
  cell: ({ row, getValue }) => (
    <Link
      className="font-medium underline-offset-4 hover:underline"
      to={`/requests/${row.original.id}${row.original.status === 'draft' ? '/edit' : ''}`}
    >
      {getValue()}
    </Link>
  ),
});
// The value is the text on screen, because search and the filter menu use it.
const status = column.accessor((row) => STATUS_LABELS[row.status], {
  id: 'status',
  header: 'Status',
  filterFn: 'equalsString',
  cell: ({ row }) => <StatusBadge status={row.original.status} />,
});
const total = column.accessor('total', {
  header: 'Total',
  sortFn: 'alphanumeric',
  enableGlobalFilter: false,
  cell: ({ getValue }) => <span className="tabular-nums">{formatMoney(getValue())}</span>,
});
const updated = column.accessor('updatedAt', {
  header: 'Updated',
  sortFn: 'text',
  enableGlobalFilter: false,
  cell: ({ getValue }) => formatDay(getValue()),
});

export const latestColumns = column.columns([number, title, status, total, updated]);

export const requestColumns = column.columns([
  number,
  title,
  column.accessor('department', { header: 'Department', filterFn: 'equalsString' }),
  column.accessor('priority', {
    header: 'Priority',
    filterFn: 'equalsString',
    // Low, Normal, High; not alphabetical.
    sortFn: (a, b) => priorityRank(a.original) - priorityRank(b.original),
  }),
  status,
  total,
  updated,
  column.display({
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    enableHiding: false,
    cell: ({ row }) =>
      row.original.status === 'draft' && (
        <DeleteDraftButton id={row.original.id} number={row.original.number} />
      ),
  }),
]);
