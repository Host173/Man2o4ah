import Link from 'next/link';
import type { ComponentPropsWithRef } from 'react';
import styles from './logo.module.css';

export type LogoProps = Omit<ComponentPropsWithRef<'span'>, 'children'> & {
  /** `dark` = white word, for navy and photos; `light` = `ink` word, for cream. */
  tone?: 'light' | 'dark';
  /** When given, the logo is a link (normally to `/`). */
  href?: string;
};

function Mark() {
  return (
    <svg
      className={styles.mark}
      width="30"
      height="30"
      viewBox="0 0 30 30"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="15" cy="15" r="13.5" strokeWidth="1.25" />
      <path
        d="M15 4.5 L17.4 12.6 L25.5 15 L17.4 17.4 L15 25.5 L12.6 17.4 L4.5 15 L12.6 12.6 Z"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Compass-star mark + "Voyara" in the serif (DESIGN.md sections 2 and 15.1). */
export function Logo({ tone = 'light', href, className, ...rest }: LogoProps) {
  const classes = [
    styles.logo,
    tone === 'dark' ? styles.dark : styles.light,
    className,
  ]
    .filter(Boolean)
    .join(' ');
  const content = (
    <>
      <Mark />
      <span className={styles.word} aria-hidden="true">
        Voyara
      </span>
    </>
  );
  if (href) {
    const { ref, ...anchorRest } = rest as ComponentPropsWithRef<'a'>;
    return (
      <Link
        href={href}
        className={classes}
        aria-label="Voyara home"
        ref={ref}
        {...anchorRest}
      >
        {content}
      </Link>
    );
  }
  return (
    <span role="img" aria-label="Voyara" className={classes} {...rest}>
      {content}
    </span>
  );
}
