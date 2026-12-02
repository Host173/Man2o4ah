'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog, Dialog } from '@/components/ui/dialog';
import { DataTable, type SortDirection } from '@/components/ui/data-table';
import { Countdown } from '@/components/ui/countdown';
import {
  DateRangePicker,
  type DateRange,
} from '@/components/ui/date-range-picker';
import { ErrorBanner } from '@/components/ui/error-banner';
import { Tabs, tabPanelProps } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { sampleColumns, sampleRows, type SampleRow } from './sample-data';
import styles from './page.module.css';

const SIMULATED_WORK_MS = 1500;

export function DateRangeDemos() {
  const [empty, setEmpty] = useState<DateRange>({ start: '', end: '' });
  const [filled, setFilled] = useState<DateRange>({
    start: '2030-06-15',
    end: '2030-06-20',
  });
  return (
    <div className={styles.fields}>
      <DateRangePicker
        label="Travel dates"
        minDate="2030-06-01"
        value={empty}
        onChange={setEmpty}
      />
      <DateRangePicker
        label="Selected dates"
        minDate="2030-06-01"
        value={filled}
        onChange={setFilled}
      />
      <DateRangePicker
        label="Date error"
        minDate="2030-06-01"
        value={empty}
        onChange={setEmpty}
        error="Choose your travel dates."
      />
      <DateRangePicker
        label="Disabled dates"
        minDate="2030-06-01"
        value={filled}
        onChange={setFilled}
        disabled
      />
    </div>
  );
}

export function CountdownDemos() {
  const [sample, setSample] = useState<{
    now: string;
    deadline: string;
  } | null>(null);
  return (
    <div className={styles.stack}>
      <div>
        <Button
          onClick={() => {
            const now = new Date();
            setSample({
              now: now.toISOString(),
              deadline: new Date(+now + 600_000).toISOString(),
            });
          }}
        >
          Start 10-minute sample hold
        </Button>
      </div>
      {sample && (
        <Countdown
          key={sample.deadline}
          initialNow={sample.now}
          holdExpiresAt={sample.deadline}
        />
      )}
      <Countdown
        initialNow="2030-06-01T12:00:00.000Z"
        holdExpiresAt="2030-06-01T11:59:59.000Z"
      />
      <p className="type-body-sm">
        Presentation only. Real booking pages supply the API deadline and their
        Search again action.
      </p>
    </div>
  );
}

export function DialogDemos() {
  const toast = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [destructiveOpen, setDestructiveOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const confirmDestructive = () => {
    setLoading(true);
    window.setTimeout(() => {
      setLoading(false);
      setDestructiveOpen(false);
      toast.success('Sample booking cancelled');
    }, SIMULATED_WORK_MS);
  };

  return (
    <div className={styles.row}>
      <Button onClick={() => setDialogOpen(true)}>Open Dialog</Button>
      <Button onClick={() => setConfirmOpen(true)}>Open Confirm</Button>
      <Button variant="danger" onClick={() => setDestructiveOpen(true)}>
        Open Destructive Confirm
      </Button>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Sample dialog"
        footer={
          <Button variant="primary" onClick={() => setDialogOpen(false)}>
            Done
          </Button>
        }
      >
        <p>
          Dialog body copy. Escape, the close button and a click on the backdrop
          close it.
        </p>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        title="Save these changes?"
        message="Placeholder confirmation message."
        confirmLabel="Save"
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success('Sample changes saved');
        }}
        onCancel={() => setConfirmOpen(false)}
      />

      <ConfirmDialog
        open={destructiveOpen}
        destructive
        loading={loading}
        title="Cancel this booking?"
        message="Focus starts on Keep Booking. Confirming shows the spinner, and Escape is ignored meanwhile."
        confirmLabel="Cancel Booking"
        cancelLabel="Keep Booking"
        onConfirm={confirmDestructive}
        onCancel={() => setDestructiveOpen(false)}
      >
        <p className={styles.preview}>Sample refund preview: 000.00</p>
      </ConfirmDialog>
    </div>
  );
}

export function ToastDemos() {
  const toast = useToast();
  return (
    <div className={styles.row}>
      <Button onClick={() => toast.success('Sample item saved')}>
        Success Toast
      </Button>
      <Button onClick={() => toast.info('Sample information updated')}>
        Info Toast
      </Button>
      <Button onClick={() => toast.error('Sample action failed')}>
        Error Toast
      </Button>
    </div>
  );
}

export function ErrorBannerDemo() {
  const toast = useToast();
  return (
    <>
      <ErrorBanner
        message="We could not load this sample list."
        onRetry={() => toast.info('Retry requested')}
      />
      <ErrorBanner message="An error without a retry action." />
    </>
  );
}

const TABS = [
  { id: 'upcoming', label: 'Upcoming', count: 2 },
  { id: 'past', label: 'Past', count: 14 },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'drafts', label: 'Drafts' },
];

export function TabsDemo() {
  const [selected, setSelected] = useState('upcoming');
  return (
    <div className={styles.stack}>
      <Tabs
        aria-label="Sample bookings"
        tabs={TABS}
        selectedId={selected}
        onSelect={setSelected}
      />
      {TABS.map((tab) => (
        <div
          key={tab.id}
          {...tabPanelProps(tab.id)}
          hidden={tab.id !== selected}
          className={`${styles.panel} type-body-sm`}
        >
          Placeholder content for the {tab.label} tab.
        </div>
      ))}
    </div>
  );
}

export function SortableTableDemo() {
  const [sort, setSort] = useState<{ key: string; direction: SortDirection }>({
    key: 'bookings',
    direction: 'desc',
  });

  const rows = useMemo(() => {
    const key = sort.key as keyof SampleRow;
    const sorted = [...sampleRows].sort((a, b) =>
      a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0,
    );
    return sort.direction === 'asc' ? sorted : sorted.reverse();
  }, [sort]);

  return (
    <DataTable
      caption="Sortable table"
      showCaption
      columns={sampleColumns}
      rows={rows}
      rowKey={(row) => row.id}
      sort={sort}
      onSortChange={(key) =>
        setSort((current) => ({
          key,
          direction:
            current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
        }))
      }
    />
  );
}
