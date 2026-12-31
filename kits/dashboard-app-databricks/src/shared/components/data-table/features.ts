import {
  columnFacetingFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  columnFilteringFeature,
  filterFn_equalsString,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  type ColumnDef,
  type RowData,
  type Table,
} from '@tanstack/react-table';

// One feature set for every DataTable. TanStack Table v9 needs each feature
// listed before the row model that depends on it.
export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString, equalsString: filterFn_equalsString },
  columnFacetingFeature,
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
  columnVisibilityFeature,
});

type Features = typeof dataTableFeatures;

export type DataTableInstance<T extends RowData> = Table<Features, T>;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- one table's columns hold different value types
export type DataTableColumn<T extends RowData> = ColumnDef<Features, T, any>;

export const dataTableColumns = <T extends RowData>() => createColumnHelper<Features, T>();
