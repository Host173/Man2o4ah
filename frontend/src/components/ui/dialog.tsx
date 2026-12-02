'use client';

import { X } from 'lucide-react';
import {
  useEffect,
  useId,
  useRef,
  type ComponentPropsWithRef,
  type MouseEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { Button } from './button';
import { IconButton } from './icon-button';
import styles from './dialog.module.css';

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type DialogProps = Omit<
  ComponentPropsWithRef<'dialog'>,
  'open' | 'onClose' | 'title' | 'children'
> & {
  open: boolean;
  /** Called on Escape, the close button and a backdrop click. The caller sets `open` to false. */
  onClose: () => void;
  title: ReactNode;
  children?: ReactNode;
  /** Right-aligned action row. */
  footer?: ReactNode;
  /** When false, Escape, the backdrop and the close button do nothing (e.g. while saving). */
  dismissible?: boolean;
  /** Element to focus when the dialog opens; defaults to the browser's choice. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeLabel?: string;
};

/**
 * Modal dialog on a native `<dialog>` opened with `showModal()` (focus trap, Escape, top layer).
 * DESIGN.md section 15.1 Dialog. Focus returns to the opener on close; body scroll is locked.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  footer,
  dismissible = true,
  initialFocusRef,
  closeLabel = 'Close',
  className,
  ref,
  ...rest
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const openRef = useRef(open);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  useEffect(() => {
    openRef.current = open;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;

    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = 'hidden';

    if (!dialog.open) dialog.showModal();
    if (initialFocusRef?.current) {
      initialFocusRef.current.focus();
    } else if (!dialog.contains(document.activeElement)) {
      // Browsers focus the first control on showModal; make sure of it everywhere.
      dialog.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    }

    const handleNativeClose = () => {
      // Closed by the browser (not by us): tell the caller.
      if (openRef.current) onCloseRef.current();
    };
    dialog.addEventListener('close', handleNativeClose);

    return () => {
      dialog.removeEventListener('close', handleNativeClose);
      if (dialog.open) dialog.close();
      root.style.overflow = previousOverflow;
      if (opener && opener.isConnected) opener.focus();
    };
  }, [open, initialFocusRef]);

  const requestClose = () => {
    if (dismissible) onClose();
  };

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    requestClose();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      // Cancelling the keydown also stops the browser's own close request.
      event.preventDefault();
      requestClose();
    }
  };

  const handleClick = (event: MouseEvent<HTMLDialogElement>) => {
    // The dialog element has no padding, so a click on it (not its content) is the backdrop.
    if (event.target === event.currentTarget) requestClose();
  };

  const setRefs = (node: HTMLDialogElement | null) => {
    dialogRef.current = node;
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };

  return (
    <dialog
      ref={setRefs}
      aria-labelledby={titleId}
      className={[styles.dialog, className].filter(Boolean).join(' ')}
      onCancel={handleCancel}
      onKeyDown={handleKeyDown}
      onClick={handleClick}
      {...rest}
    >
      {open && (
        <div className={styles.box}>
          <div className={styles.header}>
            <h2 id={titleId} className={`${styles.title} type-box-title`}>
              {title}
            </h2>
            <IconButton
              icon={X}
              label={closeLabel}
              onClick={requestClose}
              disabled={!dismissible}
              className={styles.close}
            />
          </div>
          {children !== undefined && (
            <div className={`${styles.body} type-body`}>{children}</div>
          )}
          {footer && <div className={styles.footer}>{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export type ConfirmDialogProps = {
  open: boolean;
  title: ReactNode;
  message: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** Red confirm button and initial focus on Cancel. */
  destructive?: boolean;
  /** Spinner on the confirm button; Escape, backdrop, close and Cancel are ignored meanwhile. */
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  /** Extra content under the message, e.g. a refund preview. */
  children?: ReactNode;
};

/** Confirmation before delete, cancel, block, suspend or deactivate (frontend.md section 8). */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      dismissible={!loading}
      initialFocusRef={destructive ? cancelRef : undefined}
      footer={
        <>
          <Button
            variant="secondary"
            ref={cancelRef}
            onClick={onCancel}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className={styles.message}>{message}</div>
      {children}
    </Dialog>
  );
}
