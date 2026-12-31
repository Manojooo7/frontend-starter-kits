import type { RowData } from '@tanstack/react-table';
import { Columns3 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import type { DataTableInstance } from './features';

export interface DataTableFilter {
  columnId: string;
  label: string;
}

interface DataTableToolbarProps<T extends RowData> {
  table: DataTableInstance<T>;
  searchText: string;
  searchLabel?: string;
  filters?: DataTableFilter[];
  columnToggle?: boolean;
}

// Radix Select doesn't accept an empty value.
const ALL = '__all__';

function FilterSelect<T extends RowData>({
  table,
  filter,
}: {
  table: DataTableInstance<T>;
  filter: DataTableFilter;
}) {
  const column = table.getColumn(filter.columnId);
  if (!column) return null;

  const value = column.getFilterValue();
  const active = typeof value === 'string' && value !== '' ? value : undefined;
  const found = [...column.getFacetedUniqueValues().keys()].filter(
    (option): option is string => typeof option === 'string' && option !== '',
  );
  // The chosen value stays listed even when no row has it.
  const options = [...new Set(active ? [...found, active] : found)].sort((a, b) =>
    a.localeCompare(b),
  );

  return (
    <Select
      value={active ?? ALL}
      onValueChange={(next) => column.setFilterValue(next === ALL ? undefined : next)}
    >
      <SelectTrigger aria-label={filter.label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{filter.label}: all</SelectItem>
        {options.map((option) => (
          <SelectItem key={option} value={option}>
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function ColumnMenu<T extends RowData>({ table }: { table: DataTableInstance<T> }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">
          <Columns3 /> Columns
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {table
          .getAllLeafColumns()
          .filter((column) => column.getCanHide())
          .map((column) => (
            <DropdownMenuCheckboxItem
              key={column.id}
              checked={column.getIsVisible()}
              onCheckedChange={(checked) => column.toggleVisibility(checked)}
              // Stay open, so several columns can be changed at once.
              onSelect={(event) => event.preventDefault()}
            >
              {typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id}
            </DropdownMenuCheckboxItem>
          ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function DataTableToolbar<T extends RowData>({
  table,
  searchText,
  searchLabel,
  filters = [],
  columnToggle = false,
}: DataTableToolbarProps<T>) {
  if (!searchLabel && filters.length === 0 && !columnToggle) return null;

  return (
    <div className="flex flex-wrap items-center gap-3">
      {searchLabel && (
        <Input
          type="search"
          className="max-w-xs"
          placeholder={searchLabel}
          aria-label={searchLabel}
          value={searchText}
          onChange={(event) => table.setGlobalFilter(event.target.value)}
        />
      )}
      {filters.map((filter) => (
        <FilterSelect key={filter.columnId} table={table} filter={filter} />
      ))}
      {columnToggle && (
        <div className="ml-auto">
          <ColumnMenu table={table} />
        </div>
      )}
    </div>
  );
}
