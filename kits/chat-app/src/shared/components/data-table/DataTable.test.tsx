import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { DataTable, dataTableColumns } from '.';

interface Row {
  id: string;
  name: string;
}

const column = dataTableColumns<Row>();
const columns = column.columns([column.accessor('name', { header: 'Name' })]);
const rows = ['Charlie', 'Alice', 'Bob'].map((name) => ({ id: name, name }));
const names = () => screen.getAllByRole('cell').map((cell) => cell.textContent);
const getRowId = (row: Row) => row.id;

test('sorts up, then down, and announces it', async () => {
  render(<DataTable columns={columns} data={rows} getRowId={getRowId} />);
  const header = screen.getByRole('columnheader');
  await userEvent.click(within(header).getByRole('button'));
  expect(names()).toEqual(['Alice', 'Bob', 'Charlie']);
  expect(header).toHaveAttribute('aria-sort', 'ascending');
  await userEvent.click(within(header).getByRole('button'));
  expect(names()).toEqual(['Charlie', 'Bob', 'Alice']);
});

test('searches, and says so when nothing matches', async () => {
  render(
    <DataTable
      columns={columns}
      data={rows}
      getRowId={getRowId}
      searchLabel="Search"
      emptyMessage="Nobody."
    />,
  );
  await userEvent.type(screen.getByRole('searchbox'), 'ali');
  expect(names()).toEqual(['Alice']);
  await userEvent.type(screen.getByRole('searchbox'), 'zzz');
  expect(names()).toEqual(['Nobody.']);
});

test('pages through rows', async () => {
  render(<DataTable columns={columns} data={rows} getRowId={getRowId} pageSize={2} />);
  expect(names()).toEqual(['Charlie', 'Alice']);
  expect(screen.getByText('1–2 of 3')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(names()).toEqual(['Bob']);
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('offers a retry when loading failed', async () => {
  const onRetry = vi.fn();
  render(<DataTable columns={columns} data={undefined} getRowId={getRowId} onRetry={onRetry} />);
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(onRetry).toHaveBeenCalledOnce();
});
