import { ArrowLeft, ArrowRight } from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';
import { Button } from './button';
import styles from './pagination.module.css';

export type PaginationProps = Omit<ComponentPropsWithRef<'nav'>, 'children'> & {
  page: number;
  totalPages: number;
  /** Builds the link for a page, keeping the other URL params (frontend.md section 8). */
  hrefFor: (page: number) => string;
  previousLabel?: string;
  nextLabel?: string;
};

/**
 * Link-based Previous / Next pagination (DESIGN.md section 15 Pagination). Works in Server
 * Components. Renders nothing when there is a single page.
 */
export function Pagination({
  page,
  totalPages,
  hrefFor,
  previousLabel = 'Previous',
  nextLabel = 'Next',
  className,
  'aria-label': ariaLabel = 'Pagination',
  ...rest
}: PaginationProps) {
  if (totalPages <= 1) return null;
  const isFirst = page <= 1;
  const isLast = page >= totalPages;

  return (
    <nav
      aria-label={ariaLabel}
      className={[styles.pagination, className].filter(Boolean).join(' ')}
      {...rest}
    >
      {isFirst ? (
        <Button size="compact" iconStart={ArrowLeft} disabled>
          {previousLabel}
        </Button>
      ) : (
        <Button
          size="compact"
          iconStart={ArrowLeft}
          href={hrefFor(page - 1)}
          rel="prev"
        >
          {previousLabel}
        </Button>
      )}
      <p className={`${styles.indicator} type-body-sm num`} aria-current="page">
        Page {page} of {totalPages}
      </p>
      {isLast ? (
        <Button size="compact" iconEnd={ArrowRight} disabled>
          {nextLabel}
        </Button>
      ) : (
        <Button
          size="compact"
          iconEnd={ArrowRight}
          href={hrefFor(page + 1)}
          rel="next"
        >
          {nextLabel}
        </Button>
      )}
    </nav>
  );
}
