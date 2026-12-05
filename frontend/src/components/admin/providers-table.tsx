import { UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { ProviderStatusAction } from './provider-status-action';
import {
  formatProviderLocation,
  providersHref,
  type AdminProvider,
  type ProviderStatusFilter,
  type ProviderTypeFilter,
} from './providers';
import styles from './providers.module.css';

export type ProvidersTableProps = {
  providers: AdminProvider[];
  page: number;
  totalPages: number;
  type?: ProviderTypeFilter;
  status?: ProviderStatusFilter;
  q?: string;
};

const columns: DataTableColumn<AdminProvider>[] = [
  {
    key: 'name',
    header: 'Name',
    render: (row) => <span className={styles.providerName}>{row.name}</span>,
  },
  {
    key: 'type',
    header: 'Type',
    render: (row) => (row.type === 'airline' ? 'Airline' : 'Hotel'),
  },
  {
    key: 'location',
    header: 'Code / Location',
    render: (row) => formatProviderLocation(row),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => (
      <StatusBadge
        tone={row.status === 'active' ? 'success' : 'neutral'}
        label={row.status === 'active' ? 'Active' : 'Inactive'}
      />
    ),
  },
  {
    key: 'moderatorCount',
    header: 'Moderators',
    numeric: true,
  },
  {
    key: 'actions',
    header: 'Actions',
    render: (row) => (
      <div className={styles.rowActions}>
        <Button
          variant="secondary"
          iconStart={UserPlus}
          href={`/admin/accounts/new-moderator?type=${row.type}&providerId=${row._id}`}
          prefetch={false}
          aria-label={`Add moderator for ${row.name}`}
        >
          Add moderator
        </Button>
        <ProviderStatusAction provider={row} />
      </div>
    ),
  },
];

export function ProvidersTable({
  providers,
  page,
  totalPages,
  type,
  status,
  q,
}: ProvidersTableProps) {
  return (
    <DataTable
      caption="Airlines and hotels"
      columns={columns}
      rows={providers}
      rowKey={(row) => `${row.type}:${row._id}`}
      footer={
        <Pagination
          page={page}
          totalPages={totalPages}
          hrefFor={(nextPage) =>
            providersHref({ type, status, q, page: nextPage })
          }
        />
      }
    />
  );
}
