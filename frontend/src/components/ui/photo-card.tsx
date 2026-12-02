import Link from 'next/link';
import { ArrowRight, ImageOff } from 'lucide-react';
import { useId, type ComponentPropsWithRef } from 'react';
import { Icon } from './icon';
import { RatingStars } from './rating-stars';
import styles from './photo-card.module.css';

export type PhotoCardProps = Omit<
  ComponentPropsWithRef<'a'>,
  'href' | 'title' | 'children'
> & {
  href: string;
  imageSrc?: string | null;
  /** Alt text: the place name (DESIGN.md section 8). */
  imageAlt: string;
  title: string;
  /** `undefined` hides the rating; `null` shows "No ratings yet". */
  rating?: number | null;
  reviewCount?: number;
  /** Already-formatted secondary line, e.g. a location. */
  caption?: string;
  /** Already-formatted price line, e.g. "From {price}". */
  price?: string;
  /** Outlined round arrow at the bottom right (Home). */
  showArrow?: boolean;
  /** Load the image eagerly (above the fold). */
  priority?: boolean;
  titleAs?: 'h2' | 'h3' | 'h4' | 'span';
};

/** 4:5 photo card with one full-card title link (DESIGN.md section 15.1). */
export function PhotoCard({
  href,
  imageSrc,
  imageAlt,
  title,
  rating,
  reviewCount,
  caption,
  price,
  showArrow = false,
  priority = false,
  titleAs: Title = 'h3',
  className,
  style,
  ...rest
}: PhotoCardProps) {
  const id = useId();
  const titleId = `${id}-title`;
  const detailsId = `${id}-details`;
  const hasDetails = rating !== undefined || caption || price;

  return (
    <article
      className={[styles.card, className].filter(Boolean).join(' ')}
      style={style}
      aria-labelledby={titleId}
    >
      <Link
        href={href}
        className={styles.link}
        aria-labelledby={titleId}
        aria-describedby={hasDetails ? detailsId : undefined}
        {...rest}
      />
      <div className={styles.media}>
        {imageSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc}
            alt={imageAlt}
            className={styles.image}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
          />
        ) : (
          <div
            className={styles.placeholder}
            data-testid="photo-card-placeholder"
          >
            <Icon icon={ImageOff} size={32} />
          </div>
        )}
      </div>
      <div className={styles.scrim}>
        <div className={styles.text}>
          <Title id={titleId} className={`${styles.title} type-card-name`}>
            {title}
          </Title>
          {hasDetails && (
            <div id={detailsId} className={styles.details}>
              {rating !== undefined && (
                <RatingStars
                  rating={rating}
                  reviewCount={reviewCount}
                  tone="dark"
                />
              )}
              {caption && (
                <p className={`${styles.line} type-caption`}>{caption}</p>
              )}
              {price && (
                <p className={`${styles.price} type-body-sm num`}>{price}</p>
              )}
            </div>
          )}
        </div>
        {showArrow && (
          <span className={styles.arrow} aria-hidden="true">
            <Icon icon={ArrowRight} size={16} />
          </span>
        )}
      </div>
    </article>
  );
}
