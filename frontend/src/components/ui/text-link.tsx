import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';
import { Icon } from './icon';
import styles from './text-link.module.css';

export type TextLinkProps = Omit<ComponentPropsWithRef<'a'>, 'href'> & {
  href: string;
  /** Adds a trailing 16px arrow-right ("View all →"). */
  arrow?: boolean;
};

/** Navy text link (DESIGN.md section 15.1). */
export function TextLink({
  href,
  arrow = false,
  className,
  children,
  ...rest
}: TextLinkProps) {
  return (
    <Link
      href={href}
      className={[styles.link, className].filter(Boolean).join(' ')}
      {...rest}
    >
      <span>{children}</span>
      {arrow && <Icon icon={ArrowRight} size={16} />}
    </Link>
  );
}
