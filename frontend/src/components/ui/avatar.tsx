import type { ComponentPropsWithRef } from 'react';
import styles from './avatar.module.css';

export type AvatarProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  /** The member's name: the accessible name and the source of the initials. */
  name: string;
  /** Photo URL. Without it the initials are shown. */
  src?: string | null;
  size?: 24 | 32 | 40;
  /** 2px white-60% ring, for avatars shown on photos. */
  ring?: boolean;
};

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
    .join('');
}

/** Circular member photo or initials (DESIGN.md sections 8 and 15.1). */
export function Avatar({
  name,
  src,
  size = 40,
  ring = false,
  className,
  ...rest
}: AvatarProps) {
  const classes = [
    styles.avatar,
    styles[`size${size}`],
    ring && styles.ring,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  if (src) {
    return (
      <span className={classes} {...rest}>
        {/* Plain <img>: avatar hosts are not configured for next/image (FE-52 decision). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={name}
          loading="lazy"
          width={size}
          height={size}
          className={styles.image}
        />
      </span>
    );
  }
  return (
    <span
      role="img"
      aria-label={name}
      className={`${classes} ${styles.initials}`}
      {...rest}
    >
      <span aria-hidden="true">{initialsOf(name)}</span>
    </span>
  );
}
