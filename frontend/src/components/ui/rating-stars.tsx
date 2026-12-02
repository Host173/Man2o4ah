import { Star } from 'lucide-react';
import type { ComponentPropsWithRef } from 'react';
import { Icon } from './icon';
import styles from './rating-stars.module.css';

export type RatingStarsProps = Omit<ComponentPropsWithRef<'p'>, 'children'> & {
  /** Average rating out of 5, or `null` when nobody has rated yet. */
  rating: number | null;
  reviewCount?: number;
  /** `light` on cream and cards, `dark` on photo scrims and navy. */
  tone?: 'light' | 'dark';
  /** Text when `rating` is null (DESIGN.md section 12: "no rating yet"). */
  emptyLabel?: string;
};

/** Filled star, rating and review count, with a full sentence for screen readers (section 13). */
export function RatingStars({
  rating,
  reviewCount,
  tone = 'light',
  emptyLabel = 'No ratings yet',
  className,
  ...rest
}: RatingStarsProps) {
  const classes = [
    styles.rating,
    tone === 'dark' ? styles.dark : styles.light,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (rating === null) {
    return (
      <p className={classes} {...rest}>
        <span className={styles.empty}>{emptyLabel}</span>
      </p>
    );
  }

  const value = rating.toFixed(1);
  const sentence =
    reviewCount === undefined
      ? `Rated ${value} out of 5`
      : `Rated ${value} out of 5 from ${reviewCount} ${reviewCount === 1 ? 'review' : 'reviews'}`;

  return (
    <p className={classes} {...rest}>
      <span className="visually-hidden">{sentence}</span>
      <span className={styles.visible} aria-hidden="true">
        <span className={styles.star}>
          <Icon icon={Star} size={16} fill="currentColor" />
        </span>
        <span className={`${styles.value} num`}>{value}</span>
        {reviewCount !== undefined && (
          <span className={`${styles.count} num`}>({reviewCount})</span>
        )}
      </span>
    </p>
  );
}
