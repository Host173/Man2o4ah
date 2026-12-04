'use client';

import { ImageOff } from 'lucide-react';
import { useState, type ImgHTMLAttributes } from 'react';
import { Icon } from '@/components/ui/icon';
import styles from './image-with-fallback.module.css';

export type ImageWithFallbackProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  'src'
> & {
  src?: string | null;
  alt: string;
};

/**
 * An `<img>` that never shows as broken: a missing or failed image becomes the DESIGN.md section 8
 * missing-photo box (`surface-sunken`, 32px image icon in `ink-mute`) of the same size.
 */
export function ImageWithFallback({
  src,
  alt,
  className,
  onError,
  ...rest
}: ImageWithFallbackProps) {
  // Remember which src failed, so a new src gets a fresh try.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return (
      <div
        className={[styles.missing, className].filter(Boolean).join(' ')}
        role="img"
        aria-label={alt || 'Image not available'}
        data-testid="image-missing"
      >
        <Icon icon={ImageOff} size={32} />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- same-origin /uploads URLs; api-contract §6
    <img
      src={src}
      alt={alt}
      className={className}
      onError={(event) => {
        setFailedSrc(src);
        onError?.(event);
      }}
      {...rest}
    />
  );
}
