'use client';

import { ImagePlus, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDropzone, type FileRejection } from 'react-dropzone';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { useToast } from '@/components/ui/toast';
import { isApiError } from '@/lib/api/errors';
import { IMAGE_RULES, validateImageFile } from '@/lib/images';
import { ImageWithFallback } from './image-with-fallback';
import styles from './image-uploader.module.css';

export type UploaderImage = { id: string; url: string; alt: string };

export type ImageUploaderProps = {
  /** Visible label and part of the drop zone's accessible name, e.g. "Hotel photos". */
  label: string;
  /** The images already saved. The parent owns this list and refreshes it after upload/remove. */
  images: UploaderImage[];
  /** 1 means a single replaceable image (a logo). */
  max?: number;
  /** Sends one file. Reject with an ApiError on failure; the tile then offers Retry. */
  upload: (file: File, onProgress: (fraction: number) => void) => Promise<void>;
  /** Without it the thumbnails have no remove button. */
  remove?: (id: string) => Promise<void>;
  disabled?: boolean;
  hint?: string;
};

type Tile = {
  key: number;
  file: File;
  previewUrl: string | null;
  status: 'queued' | 'uploading' | 'error';
  progress: number;
  error?: string;
};

const ACCEPT = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
} satisfies Record<(typeof IMAGE_RULES.types)[number], string[]>;

let nextTileKey = 1;

function messageOf(error: unknown): string {
  if (isApiError(error)) return error.fieldErrors().file ?? error.message;
  return 'The upload failed. Try again.';
}

function makePreview(file: File): string | null {
  return typeof URL.createObjectURL === 'function'
    ? URL.createObjectURL(file)
    : null;
}

function revoke(url: string | null) {
  if (url && typeof URL.revokeObjectURL === 'function')
    URL.revokeObjectURL(url);
}

/**
 * Drop zone, upload queue and thumbnails for one image slot group (DESIGN.md section 15.1).
 * Browser checks give feedback only; the server validates everything again.
 */
export function ImageUploader({
  label,
  images,
  max = IMAGE_RULES.maxPerItem,
  upload,
  remove,
  disabled = false,
  hint,
}: ImageUploaderProps) {
  const toast = useToast();
  const single = max === 1;

  const [tiles, setTiles] = useState<Tile[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [announcement, setAnnouncement] = useState('');
  // Reconciles finished uploads with the parent's list, in either order. A success adds 1; the
  // parent showing a new image subtracts 1. A positive balance is uploads the list does not show
  // yet: they still hold a slot, so a drop or a Retry cannot overbook the limit in that gap. A
  // negative balance is an image shown before its upload callback returned; it is only credited for
  // uploads actually in flight, so growth caused elsewhere on the page never cancels a later upload.
  const [balance, setBalance] = useState(0);
  const [seenLength, setSeenLength] = useState(images.length);
  const [toRemove, setToRemove] = useState<{ id: string; n: number } | null>(
    null,
  );
  const [removing, setRemoving] = useState(false);

  const busyRef = useRef(false);
  const tilesRef = useRef<Tile[]>([]);
  const uploadRef = useRef(upload);
  useEffect(() => {
    uploadRef.current = upload;
  });

  // Free the previews when the uploader goes away.
  useEffect(
    () => () => {
      for (const tile of tilesRef.current) revoke(tile.previewUrl);
    },
    [],
  );

  /** The one place tiles change; the ref always holds the latest list for the queue. */
  const updateTiles = useCallback((change: (all: Tile[]) => Tile[]) => {
    tilesRef.current = change(tilesRef.current);
    setTiles(tilesRef.current);
  }, []);

  const patchTile = useCallback(
    (key: number, patch: Partial<Tile>) =>
      updateTiles((all) =>
        all.map((t) => (t.key === key ? { ...t, ...patch } : t)),
      ),
    [updateTiles],
  );

  const dropTile = useCallback(
    (key: number) =>
      updateTiles((all) => {
        const gone = all.find((t) => t.key === key);
        if (gone) revoke(gone.previewUrl);
        return all.filter((t) => t.key !== key);
      }),
    [updateTiles],
  );

  // One file at a time, in order. Called when files are added, on Retry, and after each upload.
  const pump = useCallback(
    function pump() {
      if (busyRef.current) return;
      const next = tilesRef.current.find((t) => t.status === 'queued');
      if (!next) return;
      busyRef.current = true;
      patchTile(next.key, { status: 'uploading', progress: 0 });
      void (async () => {
        try {
          await uploadRef.current(next.file, (fraction) =>
            patchTile(next.key, {
              progress: Math.min(1, Math.max(0, fraction)),
            }),
          );
          if (!single) setBalance((b) => b + 1);
          dropTile(next.key);
          setAnnouncement(`Uploaded ${next.file.name}`);
        } catch (error) {
          patchTile(next.key, {
            status: 'error',
            progress: 0,
            error: messageOf(error),
          });
        } finally {
          busyRef.current = false;
          pump();
        }
      })();
    },
    [patchTile, dropTile, single],
  );

  const active = tiles.filter(
    (t) => t.status === 'queued' || t.status === 'uploading',
  ).length;
  if (images.length !== seenLength) {
    setSeenLength(images.length);
    if (images.length > seenLength) {
      const grown = images.length - seenLength;
      setBalance((b) => Math.max(-active, b - grown));
    }
  }
  const unseen = Math.max(0, balance);
  const remaining = single
    ? 1
    : Math.max(0, max - images.length - unseen - active);
  const full = !single && remaining === 0;
  const zoneDisabled = disabled || full || (single && active > 0);

  const onDrop = useCallback(
    (accepted: File[], rejected: FileRejection[]) => {
      const messages: string[] = [];
      for (const { file, errors } of rejected) {
        messages.push(
          validateImageFile(file) ??
            (errors.some((e) => e.code === 'too-many-files')
              ? 'Choose one file at a time.'
              : `${file.name} can't be added.`),
        );
      }
      const valid: File[] = [];
      for (const file of accepted) {
        const problem = validateImageFile(file);
        if (problem) messages.push(problem);
        else valid.push(file);
      }
      const take = valid.slice(0, remaining);
      if (valid.length > take.length) {
        messages.push(
          `You can add ${remaining} more image${remaining === 1 ? '' : 's'}.`,
        );
      }
      setProblems(messages);
      if (take.length > 0) {
        updateTiles((all) => [
          ...all,
          ...take.map((file): Tile => ({
            key: nextTileKey++,
            file,
            previewUrl: makePreview(file),
            status: 'queued',
            progress: 0,
          })),
        ]);
        pump();
      }
    },
    [remaining, updateTiles, pump],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: ACCEPT,
    multiple: !single,
    disabled: zoneDisabled,
    noClick: false,
    noKeyboard: false,
  });

  const root = getRootProps({
    role: 'button',
    tabIndex: zoneDisabled ? -1 : 0,
    'aria-disabled': zoneDisabled || undefined,
  });

  const retry = (tile: Tile) => {
    // The count is checked again: slots may have been filled since this file failed (GEN-08).
    if (remaining === 0) {
      setProblems([
        `${tile.file.name} can't be retried: you've added the maximum of ${max} images. Remove it.`,
      ]);
      return;
    }
    setProblems([]);
    patchTile(tile.key, { status: 'queued', progress: 0, error: undefined });
    pump();
  };

  const confirmRemove = async () => {
    if (!toRemove || !remove) return;
    setRemoving(true);
    try {
      await remove(toRemove.id);
      toast.success('Image removed');
    } catch (error) {
      toast.error(messageOf(error));
    } finally {
      setRemoving(false);
      setToRemove(null);
    }
  };

  const hasImage = images.length > 0;
  const instruction = single
    ? hasImage
      ? 'Replace logo'
      : 'Drag a logo here or choose a file'
    : null;
  const hintText = full
    ? `You've added the maximum of ${max} images.`
    : single
      ? 'JPG or PNG, up to 5 MB'
      : `JPG or PNG, up to 5 MB · ${remaining} of ${max} left`;

  return (
    <div className={styles.uploader}>
      {/* The zone's name (built from its content) starts with this label, so AT skips the copy. */}
      <span aria-hidden="true" className={`${styles.label} type-label`}>
        {label}
      </span>

      <div
        {...root}
        className={[
          styles.zone,
          isDragActive && !zoneDisabled ? styles.dragActive : '',
          zoneDisabled ? styles.disabled : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <Icon icon={ImagePlus} size={32} className={styles.zoneIcon} />
        <span className="visually-hidden">{label}:</span>{' '}
        <span className={`${styles.zoneText} type-body-sm`}>
          {instruction ??
            (full ? (
              'Image limit reached'
            ) : (
              <>
                Drag images here or <strong>choose files</strong>
              </>
            ))}
        </span>{' '}
        <span className={`${styles.zoneHint} type-caption`}>
          {hintText}
          {hint ? ` ${hint}` : ''}
        </span>
      </div>
      {/* Outside the role="button" zone: an input inside a button is a nested interactive control. */}
      <input {...getInputProps()} />

      {problems.length > 0 && (
        <div className={styles.problems} role="alert">
          {problems.map((problem, index) => (
            <p key={`${index}-${problem}`} className="type-body-sm">
              {problem}
            </p>
          ))}
        </div>
      )}

      {(images.length > 0 || tiles.length > 0) && (
        <ul className={styles.grid} aria-label={`${label}: images`}>
          {images.map((image, index) => (
            <li key={image.id} className={styles.item}>
              <div className={styles.thumb}>
                <ImageWithFallback
                  src={image.url}
                  alt={image.alt}
                  className={styles.thumbImage}
                  loading="lazy"
                />
              </div>
              {remove && (
                <IconButton
                  icon={X}
                  label={`Remove image ${index + 1}`}
                  className={styles.removeButton}
                  disabled={disabled}
                  onClick={() => setToRemove({ id: image.id, n: index + 1 })}
                />
              )}
            </li>
          ))}
          {tiles.map((tile) => (
            <li key={tile.key} className={styles.item}>
              <div className={styles.thumb}>
                {tile.previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                  <img
                    src={tile.previewUrl}
                    alt=""
                    className={styles.thumbImage}
                  />
                ) : (
                  <ImageWithFallback
                    src={null}
                    alt={tile.file.name}
                    className={styles.thumbImage}
                  />
                )}
              </div>
              <p className={`${styles.fileName} type-caption`}>
                {tile.file.name}
              </p>
              {tile.status === 'error' ? (
                <div className={styles.failed}>
                  <p className={`${styles.failedMessage} type-caption`}>
                    {tile.error}
                  </p>
                  <div className={styles.failedActions}>
                    <Button
                      size="compact"
                      variant="secondary"
                      aria-label={`Retry ${tile.file.name}`}
                      onClick={() => retry(tile)}
                      disabled={disabled}
                    >
                      Retry
                    </Button>
                    <Button
                      size="compact"
                      variant="secondary"
                      aria-label={`Remove ${tile.file.name}`}
                      onClick={() => dropTile(tile.key)}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <div
                  className={styles.track}
                  role="progressbar"
                  aria-label={`Uploading ${tile.file.name}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(tile.progress * 100)}
                >
                  <div
                    className={styles.fill}
                    style={{ width: `${Math.round(tile.progress * 100)}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>

      <ConfirmDialog
        open={toRemove !== null}
        destructive
        title="Remove this image?"
        message="The image is deleted from this item. This can't be undone."
        confirmLabel="Remove"
        loading={removing}
        onConfirm={() => void confirmRemove()}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
