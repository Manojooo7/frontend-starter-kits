import {
  useTable,
  type ColumnFiltersState,
  type RowData,
  type Updater,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/shared/ui/button';
import { Skeleton } from '@/shared/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { DataTableToolbar, type DataTableFilter } from './DataTableToolbar';
import { dataTableFeatures, type DataTableColumn, type DataTableInstance } from './features';

interface DataTableProps<T extends RowData> {
  columns: DataTableColumn<T>[];
  data: T[] | undefined;
  getRowId: (row: T) => string;
  isLoading?: boolean;
  /** Set when loading failed: shows an error row with a retry button. */
  onRetry?: () => void;
  /** Adds a search box over every text column. */
  searchLabel?: string;
  /**
   * One dropdown per column, filled with the values found in that column. Give
   * those columns `filterFn: 'equalsString'`.
   */
  filters?: DataTableFilter[];
  /** Adds a menu for hiding columns. */
  columnToggle?: boolean;
  /** Pass both to keep the chosen filters somewhere else, such as the URL. */
  columnFilters?: ColumnFiltersState;
  onColumnFiltersChange?: (updater: Updater<ColumnFiltersState>) => void;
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

function Pager<T extends RowData>({
  table,
  first,
  pageSize,
  total,
}: {
  table: DataTableInstance<T>;
  first: number;
  pageSize: number;
  total: number;
}) {
  return (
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
  );
}

/**
 * Sorting, search, filters and paging over rows already in the browser. For lists too
 * big to load at once, page on the server instead (see usePagination).
 */
export function DataTable<T extends RowData>({
  columns,
  data,
  getRowId,
  isLoading = false,
  onRetry,
  searchLabel,
  filters,
  columnToggle,
  columnFilters,
  onColumnFiltersChange,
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
    ...(columnFilters && onColumnFiltersChange
      ? { state: { columnFilters }, onColumnFiltersChange }
      : {}),
  });

  const { rows } = table.getRowModel();
  const span = table.getVisibleLeafColumns().length;
  const total = table.getPrePaginatedRowModel().rows.length;
  const first = table.state.pagination.pageIndex * pageSize + 1;

  const renderBody = () => {
    if (isLoading) {
      return (
        <MessageRow span={span}>
          <Skeleton className="h-6 w-full" />
          <span className="sr-only">Loading</span>
        </MessageRow>
      );
    }
    if (onRetry) {
      return (
        <MessageRow span={span}>
          <p className="mb-3">This list couldn&apos;t be loaded.</p>
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        </MessageRow>
      );
    }
    if (rows.length === 0) return <MessageRow span={span}>{emptyMessage}</MessageRow>;

    return rows.map((row) => (
      <TableRow key={row.id}>
        {row.getVisibleCells().map((cell) => (
          <TableCell key={cell.id}>
            <table.FlexRender cell={cell} />
          </TableCell>
        ))}
      </TableRow>
    ));
  };

  return (
    <div className="space-y-4">
      <DataTableToolbar
        table={table}
        searchText={String(table.state.globalFilter ?? '')}
        searchLabel={searchLabel}
        filters={filters}
        columnToggle={columnToggle}
      />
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
      {total > pageSize && <Pager table={table} first={first} pageSize={pageSize} total={total} />}
    </div>
  );
}
