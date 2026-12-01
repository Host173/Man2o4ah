import type { LucideIcon, LucideProps } from 'lucide-react';

/** 32 is for empty states and missing photos (DESIGN.md sections 8 and 15.1). */
export type IconSize = 16 | 20 | 24 | 32;

export type IconProps = Omit<LucideProps, 'size' | 'strokeWidth' | 'ref'> & {
  /** A lucide-react icon component, e.g. `ArrowRight`. */
  icon: LucideIcon;
  /** Rendered size in px (DESIGN.md section 7: 20 by default, 16 inside buttons and meta rows). */
  size?: IconSize;
  /** Accessible name. Without it the icon is decorative and hidden from assistive technology. */
  label?: string;
  ref?: LucideProps['ref'];
};

/** The only way components render an icon (DESIGN.md section 7): 1.75 stroke, `currentColor`. */
export function Icon({
  icon: LucideComponent,
  size = 20,
  label,
  ...rest
}: IconProps) {
  const a11y = label
    ? { role: 'img' as const, 'aria-label': label }
    : { 'aria-hidden': true as const };
  return (
    <LucideComponent
      size={size}
      strokeWidth={1.75}
      absoluteStrokeWidth
      color="currentColor"
      focusable="false"
      {...a11y}
      {...rest}
    />
  );
}
