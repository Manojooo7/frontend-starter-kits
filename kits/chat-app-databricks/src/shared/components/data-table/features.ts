import {
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  columnFilteringFeature,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  type ColumnDef,
  type RowData,
} from '@tanstack/react-table';

// One feature set for every DataTable. TanStack Table v9 needs each feature
// listed before the row model that depends on it.
export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

type Features = typeof dataTableFeatures;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- one table's columns hold different value types
export type DataTableColumn<T extends RowData> = ColumnDef<Features, T, any>;

export const dataTableColumns = <T extends RowData>() => createColumnHelper<Features, T>();
