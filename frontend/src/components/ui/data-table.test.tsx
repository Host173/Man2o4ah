import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { DataTable, type DataTableColumn } from './data-table';

type Row = { id: string; name: string; bookings: number };

const rows: Row[] = [
  { id: 'a', name: 'Sample account A', bookings: 12 },
  { id: 'b', name: 'Sample account B', bookings: 3 },
];

const columns: DataTableColumn<Row>[] = [
  { key: 'name', header: 'Name', sortable: true },
  { key: 'bookings', header: 'Bookings', numeric: true, sortable: true },
  { key: 'status', header: 'Status', render: (row) => `Row ${row.id}` },
];

describe('DataTable', () => {
  it('renders a captioned table inside a named, focusable scroll region', async () => {
    const { container } = render(
      <DataTable
        caption="Accounts"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
      />,
    );
    const table = screen.getByRole('table', { name: 'Accounts' });
    const region = screen.getByRole('region', { name: 'Accounts' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toContainElement(table);
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    expect(screen.getByRole('cell', { name: 'Row a' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('marks numeric columns for right alignment', () => {
    render(
      <DataTable
        caption="Accounts"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
      />,
    );
    expect(screen.getByRole('cell', { name: '12' })).toHaveAttribute(
      'data-numeric',
    );
    expect(
      screen.getByRole('columnheader', { name: 'Bookings' }),
    ).toHaveAttribute('data-numeric');
    expect(
      screen.getByRole('cell', { name: 'Sample account A' }),
    ).not.toHaveAttribute('data-numeric');
  });

  it('sets aria-sort on sortable headers and calls onSortChange', async () => {
    const onSortChange = vi.fn();
    const { container } = render(
      <DataTable
        caption="Accounts"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        sort={{ key: 'bookings', direction: 'desc' }}
        onSortChange={onSortChange}
      />,
    );
    expect(
      screen.getByRole('columnheader', { name: 'Bookings' }),
    ).toHaveAttribute('aria-sort', 'descending');
    expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
      'aria-sort',
      'none',
    );
    expect(
      screen.getByRole('columnheader', { name: 'Status' }),
    ).not.toHaveAttribute('aria-sort');
    await userEvent.click(screen.getByRole('button', { name: 'Name' }));
    expect(onSortChange).toHaveBeenCalledWith('name');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('never reorders rows itself', () => {
    render(
      <DataTable
        caption="Accounts"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        sort={{ key: 'bookings', direction: 'asc' }}
        onSortChange={() => {}}
      />,
    );
    const cells = screen
      .getAllByRole('cell')
      .filter((cell) => cell.hasAttribute('data-numeric'));
    expect(cells.map((cell) => cell.textContent)).toEqual(['12', '3']);
  });

  it('without onSortChange renders no sort buttons', () => {
    render(
      <DataTable
        caption="Accounts"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
      />,
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('loading: aria-busy and 5 skeleton rows', () => {
    render(
      <DataTable
        caption="Accounts"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        loading
      />,
    );
    const table = screen.getByRole('table', { name: 'Accounts' });
    expect(table).toHaveAttribute('aria-busy', 'true');
    expect(within(table).getAllByRole('row')).toHaveLength(6);
  });

  it('empty: shows the empty content in a full-width cell, and the footer', () => {
    render(
      <DataTable
        caption="Accounts"
        columns={columns}
        rows={[]}
        rowKey={(r) => r.id}
        empty={<p>No accounts match.</p>}
        footer={<p>Footer content</p>}
      />,
    );
    const cell = screen.getByRole('cell', { name: 'No accounts match.' });
    expect(cell).toHaveAttribute('colspan', '3');
    expect(screen.getByText('Footer content')).toBeInTheDocument();
  });
});
