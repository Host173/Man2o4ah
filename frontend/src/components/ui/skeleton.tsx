import type { ComponentPropsWithRef, CSSProperties } from 'react';
import styles from './skeleton.module.css';

export type SkeletonProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  /** `text` bars (12px radius), `card` (18px), `block` (12px), `circle`. */
  variant?: 'text' | 'card' | 'block' | 'circle';
  width?: number | string;
  height?: number | string;
  /** Number of text bars (text variant only); the last one is shorter. */
  lines?: number;
};

/**
 * Placeholder shaped like the content (DESIGN.md sections 8 and 11). Hidden from assistive
 * technology: the caller sets `aria-busy="true"` on the region that is loading.
 */
export function Skeleton({
  variant = 'text',
  width,
  height,
  lines = 1,
  className,
  style,
  ...rest
}: SkeletonProps) {
  const size: CSSProperties = { width, height, ...style };
  const classes = [styles.skeleton, styles[variant], className]
    .filter(Boolean)
    .join(' ');

  if (variant === 'text' && lines > 1) {
    return (
      <div
        aria-hidden="true"
        className={[styles.lines, className].filter(Boolean).join(' ')}
        style={{ width, ...style }}
        {...rest}
      >
        {Array.from({ length: lines }, (_, index) => (
          <div
            key={index}
            className={[
              styles.skeleton,
              styles.text,
              index === lines - 1 && styles.lastLine,
            ]
              .filter(Boolean)
              .join(' ')}
            style={{ height }}
          />
        ))}
      </div>
    );
  }

  return <div aria-hidden="true" className={classes} style={size} {...rest} />;
}
