import type { LucideIcon } from 'lucide-react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Icon } from './icon';
import styles from './empty-state.module.css';

export type EmptyStateProps = Omit<ComponentPropsWithRef<'div'>, 'title'> & {
  icon: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  /** At most one primary `Button` element (the next action). */
  action?: ReactNode;
  headingLevel?: 2 | 3 | 4;
  /** Background: `surface` (inside a page) or `page` (inside a surface box). */
  tone?: 'surface' | 'page';
};

/** Empty list or search result with a next action (DESIGN.md section 15.1, GEN-04). */
export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel = 2,
  tone = 'surface',
  className,
  ...rest
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={[
        styles.empty,
        tone === 'page' ? styles.page : styles.surface,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <span className={styles.icon}>
        <Icon icon={icon} size={32} />
      </span>
      <Heading className={`${styles.title} type-box-title`}>{title}</Heading>
      {description && (
        <p className={`${styles.description} type-body-sm`}>{description}</p>
      )}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
