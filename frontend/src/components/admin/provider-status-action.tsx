'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import type { AdminProvider } from './providers';

export type ProviderStatusActionProps = {
  provider: AdminProvider;
};

export function ProviderStatusAction({ provider }: ProviderStatusActionProps) {
  const router = useRouter();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlightRef = useRef(false);

  const runAction = async (action: 'deactivate' | 'reactivate') => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setPending(true);

    try {
      await apiFetch<void>(
        `/admin/providers/${encodeURIComponent(provider.type)}/${encodeURIComponent(provider._id)}/${action}`,
        { method: 'PATCH' },
      );
      setConfirmOpen(false);
      toast.success(
        action === 'deactivate'
          ? `${provider.name} deactivated`
          : `${provider.name} reactivated`,
      );
      router.refresh();
    } catch (error) {
      setConfirmOpen(false);
      if (isApiError(error)) {
        toast.error(error.message);
        if (error.statusCode === 404 || error.statusCode === 409) {
          router.refresh();
        }
      } else {
        toast.error(`Could not ${action} ${provider.name}. Please try again.`);
      }
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  };

  if (provider.status === 'active') {
    return (
      <>
        <Button
          type="button"
          variant="secondary"
          aria-label={`Deactivate ${provider.name}`}
          disabled={pending}
          onClick={() => setConfirmOpen(true)}
        >
          Deactivate
        </Button>
        <ConfirmDialog
          open={confirmOpen}
          title={`Deactivate ${provider.name}?`}
          message="Its listings will disappear from search and it can't be booked, while existing bookings stay valid."
          confirmLabel="Deactivate"
          destructive
          loading={pending}
          onConfirm={() => void runAction('deactivate')}
          onCancel={() => {
            if (!pending) setConfirmOpen(false);
          }}
        />
      </>
    );
  }

  return (
    <Button
      type="button"
      variant="secondary"
      aria-label={`Reactivate ${provider.name}`}
      loading={pending}
      disabled={pending}
      onClick={() => void runAction('reactivate')}
    >
      Reactivate
    </Button>
  );
}
