import {
  Check,
  CircleAlert,
  Clock,
  Info,
  Minus,
  type LucideIcon,
} from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';
import { Icon } from './icon';
import styles from './status-badge.module.css';

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

export type StatusBadgeProps = Omit<
  ComponentPropsWithRef<'span'>,
  'children'
> & {
  tone: StatusTone;
  /** The status word, always shown (meaning is never color-only). */
  label: string;
  /** Overrides the tone's default icon. */
  icon?: LucideIcon;
};

const DEFAULT_ICON: Record<StatusTone, LucideIcon> = {
  success: Check,
  warning: Clock,
  danger: CircleAlert,
  info: Info,
  neutral: Minus,
};

/** Status pill (DESIGN.md sections 12 and 15.1). Pages map their statuses to a tone. */
export function StatusBadge({
  tone,
  label,
  icon,
  className,
  ...rest
}: StatusBadgeProps) {
  return (
    <span
      className={[styles.badge, styles[tone], className]
        .filter(Boolean)
        .join(' ')}
      data-tone={tone}
      {...rest}
    >
      <Icon icon={icon ?? DEFAULT_ICON[tone]} size={16} />
      <span>{label}</span>
    </span>
  );
}
