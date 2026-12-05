'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import {
  MAX_QUERY_LENGTH,
  providersHref,
  type ProviderStatusFilter,
  type ProviderTypeFilter,
} from './providers';
import styles from './providers.module.css';

export type ProvidersFiltersProps = {
  type?: ProviderTypeFilter;
  status?: ProviderStatusFilter;
  q?: string;
};

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'airline', label: 'Airlines' },
  { value: 'hotel', label: 'Hotels' },
];

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

export function ProvidersFilters({ type, status, q }: ProvidersFiltersProps) {
  const router = useRouter();
  const [selectedType, setSelectedType] = useState<string>(type ?? '');
  const [selectedStatus, setSelectedStatus] = useState<string>(status ?? '');
  const [searchText, setSearchText] = useState<string>(q ?? '');

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedQ = searchText.trim();
    router.push(
      providersHref({
        type:
          selectedType === 'airline' || selectedType === 'hotel'
            ? selectedType
            : undefined,
        status:
          selectedStatus === 'active' || selectedStatus === 'inactive'
            ? selectedStatus
            : undefined,
        q: trimmedQ
          ? Array.from(trimmedQ).slice(0, MAX_QUERY_LENGTH).join('')
          : undefined,
        page: 1,
      }),
    );
  };

  const handleClear = () => {
    setSelectedType('');
    setSelectedStatus('');
    setSearchText('');
    router.push('/admin/providers');
  };

  return (
    <form
      className={styles.filtersForm}
      onSubmit={handleSubmit}
      aria-label="Filter providers"
    >
      <div className={styles.filterField}>
        <SelectField
          label="Type"
          options={TYPE_OPTIONS}
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        />
      </div>
      <div className={styles.filterField}>
        <SelectField
          label="Status"
          options={STATUS_OPTIONS}
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
        />
      </div>
      <div className={styles.searchField}>
        <TextField
          label="Search"
          value={searchText}
          maxLength={MAX_QUERY_LENGTH}
          placeholder="Name or airline code"
          onChange={(e) => setSearchText(e.target.value)}
        />
      </div>
      <div className={styles.filterActions}>
        <Button type="submit" variant="primary">
          Apply
        </Button>
        <Button type="button" variant="secondary" onClick={handleClear}>
          Clear
        </Button>
      </div>
    </form>
  );
}
