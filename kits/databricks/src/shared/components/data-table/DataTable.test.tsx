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

test('filters by a column value, and hides a column', async () => {
  interface Person extends Row {
    team: string;
  }
  const person = dataTableColumns<Person>();
  const personColumns = person.columns([
    person.accessor('name', { header: 'Name' }),
    person.accessor('team', { header: 'Team', filterFn: 'equalsString' }),
  ]);
  const people = rows.map((row, index) => ({ ...row, team: index === 1 ? 'Legal' : 'Sales' }));
  render(
    <DataTable
      columns={personColumns}
      data={people}
      getRowId={getRowId}
      filters={[{ columnId: 'team', label: 'Team' }]}
      columnToggle
    />,
  );

  screen.getByRole('combobox', { name: 'Team' }).focus();
  await userEvent.keyboard('{Enter}');
  await userEvent.click(await screen.findByRole('option', { name: 'Legal' }));
  expect(names()).toEqual(['Alice', 'Legal']);

  await userEvent.click(screen.getByRole('button', { name: 'Columns' }));
  await userEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Team' }));
  await userEvent.keyboard('{Escape}');
  expect(names()).toEqual(['Alice']);
});
