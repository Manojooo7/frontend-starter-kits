import { useTable, type RowData } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Skeleton } from '@/shared/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { dataTableFeatures, type DataTableColumn } from './features';

interface DataTableProps<T extends RowData> {
  columns: DataTableColumn<T>[];
  data: T[] | undefined;
  getRowId: (row: T) => string;
  isLoading?: boolean;
  /** Set when loading failed: shows an error row with a retry button. */
  onRetry?: () => void;
  /** Adds a search box over every text column. */
  searchLabel?: string;
  emptyMessage?: string;
  pageSize?: number;
}

// Stable, because a new [] on every render would make the table recompute forever.
const NO_ROWS: never[] = [];

function SortIcon({ sorted }: { sorted: false | 'asc' | 'desc' }) {
  if (sorted === 'asc') return <ArrowUp className="size-3" />;
  if (sorted === 'desc') return <ArrowDown className="size-3" />;
  return <ArrowUpDown className="size-3 opacity-40" />;
}

const ariaSort = (sorted: false | 'asc' | 'desc') => {
  if (!sorted) return undefined;
  return sorted === 'asc' ? 'ascending' : 'descending';
};

function MessageRow({ span, children }: { span: number; children: ReactNode }) {
  return (
    <TableRow>
      <TableCell colSpan={span} className="text-muted-foreground py-10 text-center">
        {children}
      </TableCell>
    </TableRow>
  );
}

/**
 * Sorting, search and paging over rows already in the browser. For lists too
 * big to load at once, page on the server instead (see usePagination).
 */
export function DataTable<T extends RowData>({
  columns,
  data,
  getRowId,
  isLoading = false,
  onRetry,
  searchLabel,
  emptyMessage = 'Nothing to show.',
  pageSize = 10,
}: DataTableProps<T>) {
  const table = useTable({
    features: dataTableFeatures,
    columns,
    data: data ?? NO_ROWS,
    getRowId,
    globalFilterFn: 'includesString',
    initialState: { pagination: { pageIndex: 0, pageSize } },
  });

  const { rows } = table.getRowModel();
  const total = table.getPrePaginatedRowModel().rows.length;
  const first = table.state.pagination.pageIndex * pageSize + 1;

  const renderBody = () => {
    if (isLoading) {
      return (
        <MessageRow span={columns.length}>
          <Skeleton className="h-6 w-full" />
          <span className="sr-only">Loading</span>
        </MessageRow>
      );
    }
    if (onRetry) {
      return (
        <MessageRow span={columns.length}>
          <p className="mb-3">This list couldn&apos;t be loaded.</p>
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </MessageRow>
      );
    }
    if (rows.length === 0) return <MessageRow span={columns.length}>{emptyMessage}</MessageRow>;

    return rows.map((row) => (
      <TableRow key={row.id}>
        {row.getAllCells().map((cell) => (
          <TableCell key={cell.id}>
            <table.FlexRender cell={cell} />
          </TableCell>
        ))}
      </TableRow>
    ));
  };

  return (
    <div className="space-y-4">
      {searchLabel && (
        <Input
          type="search"
          className="max-w-xs"
          placeholder={searchLabel}
          aria-label={searchLabel}
          value={String(table.state.globalFilter ?? '')}
          onChange={(event) => table.setGlobalFilter(event.target.value)}
        />
      )}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  return (
                    <TableHead key={header.id} aria-sort={ariaSort(sorted)}>
                      {header.column.getCanSort() ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          <table.FlexRender header={header} />
                          <SortIcon sorted={sorted} />
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>{renderBody()}</TableBody>
        </Table>
      </div>
      {total > pageSize && (
        <div className="text-muted-foreground flex items-center justify-end gap-3 text-sm">
          <span>
            {first}–{Math.min(first + pageSize - 1, total)} of {total}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
