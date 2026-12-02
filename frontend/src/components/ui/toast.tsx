'use client';

import {
  CircleAlert,
  CircleCheck,
  Info,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Icon } from './icon';
import { IconButton } from './icon-button';
import styles from './toast.module.css';

type ToastKind = 'success' | 'error' | 'info';
type ToastEntry = { id: number; kind: ToastKind; message: string };

export type ToastApi = {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
};

/** Auto-dismiss delay (DESIGN.md section 11: "A toast, 4s"). */
export const TOAST_DURATION_MS = 4000;
const MAX_VISIBLE = 3;

const ToastContext = createContext<ToastApi | null>(null);

let nextToastId = 1;

const KIND_ICON: Record<ToastKind, LucideIcon> = {
  success: CircleCheck,
  error: CircleAlert,
  info: Info,
};

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastEntry;
  onDismiss: (id: number) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const remaining = useRef(TOAST_DURATION_MS);

  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt;
    };
  }, [paused, onDismiss, toast.id]);

  return (
    <li
      className={styles.toast}
      data-kind={toast.kind}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setFocused(false);
      }}
    >
      <span className={styles.icon}>
        <Icon icon={KIND_ICON[toast.kind]} size={20} />
      </span>
      <p className={`${styles.message} type-body-sm`}>{toast.message}</p>
      <IconButton
        icon={X}
        label="Dismiss notification"
        tone="dark"
        iconSize={16}
        className={styles.close}
        onClick={() => onDismiss(toast.id)}
      />
    </li>
  );
}

/** Renders the toast regions once, near the root (root layout). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const api = useMemo<ToastApi>(() => {
    const push = (kind: ToastKind) => (message: string) => {
      const id = nextToastId++;
      setToasts((current) =>
        [...current, { id, kind, message }].slice(-MAX_VISIBLE),
      );
    };
    return {
      success: push('success'),
      error: push('error'),
      info: push('info'),
    };
  }, []);

  const polite = toasts.filter((toast) => toast.kind !== 'error');
  const errors = toasts.filter((toast) => toast.kind === 'error');

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={`${styles.viewport} on-dark`}>
        <div role="status" aria-live="polite" aria-label="Notifications">
          {polite.length > 0 && (
            <ol className={styles.list}>
              {polite.map((toast) => (
                <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
              ))}
            </ol>
          )}
        </div>
        <div role="alert" aria-label="Errors">
          {errors.length > 0 && (
            <ol className={styles.list}>
              {errors.map((toast) => (
                <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
              ))}
            </ol>
          )}
        </div>
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Quick, transient feedback: `success`, `error` and `info` toasts that disappear after 4s.
 *
 * Never use a toast for a problem the user must fix (DESIGN.md section 11): field errors and
 * form-level problems stay inline (`TextField` `error`, `ErrorBanner`), because a toast vanishes.
 */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error('useToast must be used inside <ToastProvider>.');
  return api;
}
