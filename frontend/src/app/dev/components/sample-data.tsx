import type { DataTableColumn } from '@/components/ui/data-table';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';

/** Clearly fake rows for the component preview. */
export type SampleRow = {
  id: string;
  name: string;
  role: string;
  bookings: number;
  status: 'Active' | 'Suspended' | 'Pending';
};

export const sampleRows: SampleRow[] = [
  {
    id: 'r1',
    name: 'Sample account A',
    role: 'Traveller',
    bookings: 12,
    status: 'Active',
  },
  {
    id: 'r2',
    name: 'Sample account B',
    role: 'Moderator',
    bookings: 3,
    status: 'Pending',
  },
  {
    id: 'r3',
    name: 'Sample account C',
    role: 'Traveller',
    bookings: 148,
    status: 'Suspended',
  },
  {
    id: 'r4',
    name: 'Sample account D',
    role: 'Admin',
    bookings: 0,
    status: 'Active',
  },
];

const TONE: Record<SampleRow['status'], StatusTone> = {
  Active: 'success',
  Pending: 'warning',
  Suspended: 'neutral',
};

export const sampleColumns: DataTableColumn<SampleRow>[] = [
  { key: 'name', header: 'Name', sortable: true },
  { key: 'role', header: 'Role' },
  { key: 'bookings', header: 'Bookings', numeric: true, sortable: true },
  {
    key: 'status',
    header: 'Status',
    render: (row) => <StatusBadge tone={TONE[row.status]} label={row.status} />,
  },
];
