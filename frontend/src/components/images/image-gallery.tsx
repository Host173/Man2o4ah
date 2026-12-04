'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Dialog } from '@/components/ui/dialog';
import { IconButton } from '@/components/ui/icon-button';
import { ImageWithFallback } from './image-with-fallback';
import styles from './image-gallery.module.css';

export type GalleryImage = { id: string; url: string; alt: string };

export type ImageGalleryProps = {
  images: GalleryImage[];
  /** Names the gallery and the lightbox, e.g. "Hotel photos". */
  label: string;
};

/** Thumbnail grid with a lightbox (DESIGN.md section 15.1 ImageGallery). Renders nothing without images. */
export function ImageGallery({ images, label }: ImageGalleryProps) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const previousRef = useRef<HTMLButtonElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const total = images.length;
  const isOpen = openIndex !== null && openIndex < total;
  const index = isOpen ? openIndex : 0;

  // Arrow keys move between images while the lightbox is open. No wrap-around.
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') {
        setOpenIndex((i) => (i === null ? i : Math.min(total - 1, i + 1)));
      } else if (event.key === 'ArrowLeft') {
        setOpenIndex((i) => (i === null ? i : Math.max(0, i - 1)));
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, total]);

  // A button that just became disabled drops focus; keep it inside the dialog.
  useEffect(() => {
    if (!isOpen) return;
    const active = document.activeElement;
    if (
      active &&
      active !== document.body &&
      !(active as HTMLButtonElement).disabled
    )
      return;
    (index === total - 1 ? previousRef : nextRef).current?.focus();
  }, [isOpen, index, total]);

  if (total === 0) return null;
  const current = images[index];

  return (
    <>
      <ul className={styles.grid} aria-label={label}>
        {images.map((image, i) => (
          <li key={image.id}>
            <button
              type="button"
              className={styles.thumb}
              aria-label={`Open image ${i + 1} of ${total}: ${image.alt}`}
              onClick={() => setOpenIndex(i)}
            >
              <ImageWithFallback
                src={image.url}
                alt=""
                className={styles.thumbImage}
                loading="lazy"
              />
            </button>
          </li>
        ))}
      </ul>

      <Dialog
        open={isOpen}
        onClose={() => setOpenIndex(null)}
        title={label}
        className={styles.lightbox}
      >
        <div className={styles.stage}>
          <ImageWithFallback
            key={current.url}
            src={current.url}
            alt={current.alt}
            className={styles.image}
          />
        </div>
        <div className={styles.controls}>
          <IconButton
            ref={previousRef}
            icon={ChevronLeft}
            label="Previous image"
            disabled={index === 0}
            onClick={() => setOpenIndex(Math.max(0, index - 1))}
          />
          <p className={`${styles.counter} type-caption`} aria-live="polite">
            Image {index + 1} of {total}
          </p>
          <IconButton
            ref={nextRef}
            icon={ChevronRight}
            label="Next image"
            disabled={index === total - 1}
            onClick={() => setOpenIndex(Math.min(total - 1, index + 1))}
          />
        </div>
      </Dialog>
    </>
  );
}
