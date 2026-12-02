'use client';

import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './icon';
import styles from './countdown.module.css';

export type CountdownProps = {
  /** Absolute ISO instant returned by the booking API, never a new ten-minute duration. */
  holdExpiresAt: string;
  /** Server-render timestamp; pass the same value through hydration. */
  initialNow: string;
  /** UI notification only. The backend owns expiry and inventory release. */
  onExpire?: () => void;
};

/** FE-52 presentation shell for DESIGN.md's HoldTimer; no fetching or booking mutations. */
export function Countdown({
  holdExpiresAt,
  initialNow,
  onExpire,
}: CountdownProps) {
  const deadline = Date.parse(holdExpiresAt);
  const initialTime = Date.parse(initialNow);
  if (!Number.isFinite(deadline) || !Number.isFinite(initialTime)) {
    throw new RangeError(
      'Countdown needs valid holdExpiresAt and initialNow instants.',
    );
  }

  const [now, setNow] = useState(initialTime);
  const notifiedDeadline = useRef<string | null>(null);
  const remaining = Math.max(0, Math.ceil((deadline - now) / 1000));
  const expired = remaining === 0;

  useEffect(() => {
    if (expired) return;
    const update = () => setNow(Date.now());
    const firstTick = window.setTimeout(update, 0);
    const interval = window.setInterval(update, 1000);
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(interval);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [expired, holdExpiresAt]);

  useEffect(() => {
    if (expired && notifiedDeadline.current !== holdExpiresAt) {
      notifiedDeadline.current = holdExpiresAt;
      onExpire?.();
    }
  }, [expired, holdExpiresAt, onExpire]);

  const minutes = Math.floor(remaining / 60)
    .toString()
    .padStart(2, '0');
  const seconds = (remaining % 60).toString().padStart(2, '0');

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={`${styles.banner} type-body-sm`}
    >
      <Icon icon={Clock} />
      {expired ? (
        <span>Your hold expired</span>
      ) : (
        <span>
          Time left to complete payment:{' '}
          <time
            className={`${styles.remaining} num`}
            dateTime={`PT${remaining}S`}
          >
            {minutes}:{seconds}
          </time>
        </span>
      )}
    </div>
  );
}
