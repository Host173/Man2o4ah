import Link, { type LinkProps } from 'next/link';
import type { LucideIcon } from 'lucide-react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Icon } from './icon';
import styles from './button.module.css';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger';
/**
 * `md` 44px pill, `lg` 52px pill (full-width primary and search),
 * `compact` 40px with a 12px radius (only for Pagination, DESIGN.md section 15 Pagination).
 */
export type ButtonSize = 'md' | 'lg' | 'compact';

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  /** Shows a spinner, sets `aria-busy` and disables the button. */
  loading?: boolean;
  iconStart?: LucideIcon;
  /** Continue actions use `ArrowRight` here. */
  iconEnd?: LucideIcon;
  className?: string;
  children: ReactNode;
};

export type ButtonAsButtonProps = CommonProps &
  Omit<ComponentPropsWithRef<'button'>, keyof CommonProps> & {
    href?: undefined;
  };

export type ButtonAsLinkProps = CommonProps &
  Omit<ComponentPropsWithRef<'a'>, keyof CommonProps | 'href'> & {
    /** Renders a Next `Link` with the button look. */
    href: string;
    prefetch?: LinkProps['prefetch'];
    /** Disabled/loading links have no `href` or click callbacks and set `aria-disabled`. */
    disabled?: boolean;
  };

export type ButtonProps = ButtonAsButtonProps | ButtonAsLinkProps;

/** Pill button (DESIGN.md section 15.1). The label is the caller's text and is not transformed. */
export function Button({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  loading = false,
  iconStart,
  iconEnd,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    styles.button,
    styles[variant],
    styles[size],
    fullWidth && styles.fullWidth,
    loading && styles.loading,
    loading && iconStart && styles.loadingWithIcon,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      {loading ? (
        <span className={styles.spinner} aria-hidden="true" />
      ) : (
        iconStart && <Icon icon={iconStart} size={16} />
      )}
      <span className={styles.label}>{children}</span>
      {iconEnd && <Icon icon={iconEnd} size={16} />}
    </>
  );

  if (rest.href !== undefined) {
    const { href, disabled, prefetch, ...anchorRest } = rest as Omit<
      ButtonAsLinkProps,
      keyof CommonProps
    >;
    if (disabled || loading) {
      return (
        <a
          {...anchorRest}
          onClick={undefined}
          onClickCapture={undefined}
          role="link"
          aria-disabled="true"
          aria-busy={loading || undefined}
          className={classes}
        >
          {content}
        </a>
      );
    }
    return (
      <Link href={href} prefetch={prefetch} className={classes} {...anchorRest}>
        {content}
      </Link>
    );
  }

  const {
    type = 'button',
    disabled,
    ...buttonRest
  } = rest as Omit<ButtonAsButtonProps, keyof CommonProps | 'href'>;
  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...buttonRest}
    >
      {content}
    </button>
  );
}
