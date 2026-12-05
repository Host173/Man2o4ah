'use client';

import { CheckCircle2, EyeOff, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { revalidateModeratedContent } from '@/app/admin/reports/actions';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import {
  deleteDialogCopy,
  reportTargetLabel,
  type ReportAction,
  type ReportTargetType,
} from './reports';
import styles from './reports.module.css';

export type ReportActionsProps = {
  reportId: string;
  targetType: ReportTargetType;
  targetId: string;
  authorId?: string;
};

const SUCCESS_MESSAGES: Record<ReportAction, string> = {
  dismiss: 'Report dismissed',
  hide: 'Content hidden',
  delete: 'Content deleted',
};

export function ReportActions({
  reportId,
  targetType,
  targetId,
  authorId,
}: ReportActionsProps) {
  const router = useRouter();
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<ReportAction | null>(null);
  const inFlightRef = useRef(false);

  const label = reportTargetLabel(targetType);
  const dialogCopy = deleteDialogCopy(targetType);
  const isBusy = pendingAction !== null;

  const resolve = async (action: ReportAction) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setPendingAction(action);

    try {
      await apiFetch(`/admin/reports/${encodeURIComponent(reportId)}`, {
        method: 'PATCH',
        json: { action },
      });

      if (action === 'hide' || action === 'delete') {
        try {
          await revalidateModeratedContent({ targetType, targetId, authorId });
        } catch {
          // Non-fatal: the moderation action succeeded; local view still refreshes.
        }
      }

      setConfirmOpen(false);
      toast.success(SUCCESS_MESSAGES[action]);
      router.refresh();
    } catch (error) {
      setConfirmOpen(false);
      if (isApiError(error)) {
        toast.error(error.message);
        if (error.statusCode === 404 || error.statusCode === 409) {
          router.refresh();
        }
      } else {
        toast.error('Could not update report. Please try again.');
      }
    } finally {
      inFlightRef.current = false;
      setPendingAction(null);
    }
  };

  return (
    <div className={styles.actions}>
      <Button
        variant="secondary"
        iconStart={CheckCircle2}
        aria-label={`Dismiss ${label}`}
        loading={pendingAction === 'dismiss'}
        disabled={isBusy}
        onClick={() => void resolve('dismiss')}
      >
        Dismiss
      </Button>
      <Button
        variant="secondary"
        iconStart={EyeOff}
        aria-label={`Hide ${label}`}
        loading={pendingAction === 'hide'}
        disabled={isBusy}
        onClick={() => void resolve('hide')}
      >
        Hide
      </Button>
      <Button
        variant="danger"
        iconStart={Trash2}
        aria-label={`Delete ${label}`}
        loading={pendingAction === 'delete'}
        disabled={isBusy}
        onClick={() => setConfirmOpen(true)}
      >
        Delete
      </Button>

      <ConfirmDialog
        open={confirmOpen}
        title={dialogCopy.title}
        message={dialogCopy.message}
        confirmLabel={dialogCopy.confirmLabel}
        destructive
        loading={pendingAction === 'delete'}
        onConfirm={() => void resolve('delete')}
        onCancel={() => {
          if (!isBusy) setConfirmOpen(false);
        }}
      />
    </div>
  );
}
