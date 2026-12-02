import type { LucideIcon } from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';
import { Icon, type IconSize } from './icon';
import styles from './icon-button.module.css';

export type IconButtonProps = Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'aria-label'
> & {
  icon: LucideIcon;
  /** Required accessible name, e.g. "Notifications, 3 unread". */
  label: string;
  /** `light` for cream surfaces (default), `dark` for navy and photos. */
  tone?: 'light' | 'dark';
  iconSize?: IconSize;
  /** Small count bubble; decorative, so put the count in `label` too. */
  badge?: number;
};

/** 44px round icon-only button (DESIGN.md section 15.1). */
export function IconButton({
  icon,
  label,
  tone = 'light',
  iconSize = 20,
  badge,
  type = 'button',
  className,
  ...rest
}: IconButtonProps) {
  const classes = [
    styles.iconButton,
    tone === 'dark' ? styles.dark : styles.light,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <button type={type} aria-label={label} className={classes} {...rest}>
      <Icon icon={icon} size={iconSize} />
      {badge !== undefined && badge > 0 && (
        <span className={`${styles.badge} num`} aria-hidden="true">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  );
}
