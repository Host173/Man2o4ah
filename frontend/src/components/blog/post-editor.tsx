'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { RefreshCw, Save, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { revalidatePostPaths } from '@/app/blog/actions';
import {
  ImageUploader,
  type UploaderImage,
} from '@/components/images/image-uploader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { ErrorBanner } from '@/components/ui/error-banner';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import type { Schemas } from '@/lib/api/types';
import { uploadFile } from '@/lib/api/upload';
import { IMAGE_RULES } from '@/lib/images';
import {
  BODY_MAX,
  TITLE_MAX,
  codePointLength,
  normalizeTags,
  postFormSchema,
  type PostFormValues,
} from '@/lib/validation/blog';
import styles from './post-editor.module.css';
import { TagInput } from './tag-input';
import { useUnsavedChangesGuard } from './use-unsaved-changes-guard';

type QueuedImage = {
  id: string;
  file: File;
  previewUrl: string | null;
  error?: string;
};

export type PostEditorProps =
  | { mode: 'create'; post?: undefined }
  | { mode: 'edit'; post: Schemas['PostResponseDto'] };

let nextQueuedId = 1;

function makePreviewUrl(file: File): string | null {
  return typeof URL.createObjectURL === 'function'
    ? URL.createObjectURL(file)
    : null;
}

function revokePreviewUrl(url: string | null) {
  if (url && typeof URL.revokeObjectURL === 'function') {
    URL.revokeObjectURL(url);
  }
}

export function PostEditor({ mode, post }: PostEditorProps) {
  const router = useRouter();
  const toast = useToast();

  const [postId, setPostId] = useState<string | null>(
    mode === 'edit' ? post._id : null,
  );
  const postIdRef = useRef<string | null>(mode === 'edit' ? post._id : null);

  const [uploadedImages, setUploadedImages] = useState<
    Schemas['PostImageResponseDto'][]
  >(mode === 'edit' ? post.images : []);
  const [queuedImages, setQueuedImages] = useState<QueuedImage[]>([]);
  const queuedImagesRef = useRef<QueuedImage[]>([]);

  const [submittingAction, setSubmittingAction] = useState<
    'draft' | 'published' | 'retry' | null
  >(null);
  const inFlightRef = useRef(false);

  const updateQueued = (change: (items: QueuedImage[]) => QueuedImage[]) => {
    queuedImagesRef.current = change(queuedImagesRef.current);
    setQueuedImages(queuedImagesRef.current);
  };

  useEffect(() => {
    return () => {
      for (const item of queuedImagesRef.current) {
        revokePreviewUrl(item.previewUrl);
      }
    };
  }, []);

  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<PostFormValues>({
    resolver: zodResolver(postFormSchema),
    defaultValues: {
      title: mode === 'edit' ? post.title : '',
      body: mode === 'edit' ? post.body : '',
      tags: mode === 'edit' ? post.tags : [],
    },
  });

  const watchedTitle = useWatch({ control, name: 'title' }) ?? '';
  const watchedBody = useWatch({ control, name: 'body' }) ?? '';

  const hasUnsavedChanges = isDirty || queuedImages.length > 0;
  const { dialogOpen, confirmLeave, cancelLeave, allowNextNavigation } =
    useUnsavedChangesGuard({ dirty: hasUnsavedChanges });

  const uploaderImages: UploaderImage[] = [
    ...uploadedImages.map((img, index) => ({
      id: img._id,
      url: img.url,
      alt: `Post image ${index + 1}`,
    })),
    ...queuedImages.map((item) => ({
      id: item.id,
      url: item.previewUrl ?? '',
      alt: item.file.name,
    })),
  ];

  const handleUploaderUpload = async (
    file: File,
    onProgress: (fraction: number) => void,
  ) => {
    const activeId = postIdRef.current;
    if (activeId) {
      const updated = await uploadFile<Schemas['PostResponseDto']>(
        `/posts/${encodeURIComponent(activeId)}/images`,
        file,
        { onProgress },
      );
      setUploadedImages(updated.images);
      return;
    }

    const previewUrl = makePreviewUrl(file);
    updateQueued((items) => [
      ...items,
      {
        id: `queued-${nextQueuedId++}`,
        file,
        previewUrl,
      },
    ]);
    onProgress(1);
  };

  const handleUploaderRemove = async (id: string) => {
    const queued = queuedImagesRef.current.find((item) => item.id === id);
    if (queued) {
      revokePreviewUrl(queued.previewUrl);
      updateQueued((items) => items.filter((item) => item.id !== id));
      return;
    }

    const activeId = postIdRef.current;
    if (!activeId) return;

    await apiFetch<void>(
      `/posts/${encodeURIComponent(activeId)}/images/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    );
    setUploadedImages((items) => items.filter((img) => img._id !== id));
  };

  const uploadQueuedSequentially = async (targetPostId: string) => {
    const pending = [...queuedImagesRef.current];
    const failedNames: string[] = [];

    for (const item of pending) {
      try {
        const updated = await uploadFile<Schemas['PostResponseDto']>(
          `/posts/${encodeURIComponent(targetPostId)}/images`,
          item.file,
        );
        setUploadedImages(updated.images);
        revokePreviewUrl(item.previewUrl);
        updateQueued((items) => items.filter((q) => q.id !== item.id));
      } catch (error) {
        const message = isApiError(error)
          ? error.message
          : 'Upload failed. Try again.';
        failedNames.push(item.file.name);
        updateQueued((items) =>
          items.map((q) => (q.id === item.id ? { ...q, error: message } : q)),
        );
      }
    }

    return failedNames;
  };

  const applyServerErrors = (error: unknown) => {
    if (!isApiError(error)) {
      toast.error('Something went wrong. Please try again.');
      return;
    }

    let mappedField = false;
    for (const detail of error.details) {
      if (
        detail.field === 'title' ||
        detail.field === 'body' ||
        detail.field === 'tags'
      ) {
        setError(detail.field, { message: detail.message });
        mappedField = true;
      }
    }

    if (!mappedField || error.details.length === 0) {
      toast.error(error.message);
    } else {
      toast.error(error.message);
    }
  };

  const finishSave = async (
    saved: Schemas['PostResponseDto'],
    targetStatus: 'draft' | 'published',
  ) => {
    if (targetStatus === 'published') {
      try {
        await revalidatePostPaths(saved._id);
      } catch {
        // Non-fatal: the post was already saved/published.
      }
      allowNextNavigation();
      toast.success(
        mode === 'edit' && post.status === 'published'
          ? 'Post updated'
          : 'Post published',
      );
      router.push(`/blog/${saved._id}`);
      return;
    }

    if (mode === 'edit' || postIdRef.current !== null) {
      reset({
        title: saved.title,
        body: saved.body,
        tags: saved.tags,
      });
      if (mode === 'create') {
        allowNextNavigation();
        toast.success('Draft saved');
        router.push('/blog/mine');
        return;
      }
      toast.success('Draft saved');
      router.refresh();
      return;
    }

    allowNextNavigation();
    toast.success('Draft saved');
    router.push('/blog/mine');
  };

  const submitWithStatus = (targetStatus: 'draft' | 'published') =>
    handleSubmit(async (values) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setSubmittingAction(targetStatus);

      const normalizedTags = normalizeTags(values.tags);
      const payload = {
        title: values.title.trim(),
        body: values.body,
        tags: normalizedTags,
      };

      try {
        let activeId = postIdRef.current;

        if (!activeId) {
          const initialStatus =
            queuedImagesRef.current.length > 0 ? 'draft' : targetStatus;
          const created = await apiFetch<Schemas['PostResponseDto']>('/posts', {
            method: 'POST',
            json: {
              ...payload,
              status: initialStatus,
            },
          });
          activeId = created._id;
          postIdRef.current = activeId;
          setPostId(activeId);

          if (queuedImagesRef.current.length === 0) {
            await finishSave(created, targetStatus);
            return;
          }

          const failedNames = await uploadQueuedSequentially(activeId);
          if (failedNames.length > 0) {
            reset(payload);
            toast.error(
              `Draft saved, but failed to upload: ${failedNames.join(', ')}`,
            );
            return;
          }

          if (targetStatus === 'published') {
            const published = await apiFetch<Schemas['PostResponseDto']>(
              `/posts/${encodeURIComponent(activeId)}`,
              {
                method: 'PATCH',
                json: { status: 'published' },
              },
            );
            await finishSave(published, 'published');
          } else {
            await finishSave(created, 'draft');
          }
          return;
        }

        if (queuedImagesRef.current.length > 0) {
          const failedNames = await uploadQueuedSequentially(activeId);
          if (failedNames.length > 0) {
            toast.error(
              `Draft saved, but failed to upload: ${failedNames.join(', ')}`,
            );
            return;
          }
        }

        const updated = await apiFetch<Schemas['PostResponseDto']>(
          `/posts/${encodeURIComponent(activeId)}`,
          {
            method: 'PATCH',
            json: {
              ...payload,
              status: targetStatus,
            },
          },
        );
        await finishSave(updated, targetStatus);
      } catch (error) {
        applyServerErrors(error);
      } finally {
        inFlightRef.current = false;
        setSubmittingAction(null);
      }
    });

  const handleRetryFailedUploads = async () => {
    const activeId = postIdRef.current;
    if (!activeId || inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmittingAction('retry');

    try {
      const failedNames = await uploadQueuedSequentially(activeId);
      if (failedNames.length > 0) {
        toast.error(
          `Draft saved, but failed to upload: ${failedNames.join(', ')}`,
        );
      } else {
        toast.success('Images uploaded');
      }
    } finally {
      inFlightRef.current = false;
      setSubmittingAction(null);
    }
  };

  const failedQueued = queuedImages.filter((item) => Boolean(item.error));
  const isBusy = submittingAction !== null;
  const isAlreadyPublished = mode === 'edit' && post.status === 'published';

  return (
    <main id="main" className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">
            {mode === 'edit' ? 'Edit post' : 'Write a post'}
          </h1>
          <p className={`${styles.subtitle} type-body-sm`}>
            Share your travel tips, stories, and up to 5 photos.
          </p>
        </div>
        <Button variant="secondary" href="/blog/mine" prefetch={false}>
          Back to my posts
        </Button>
      </header>

      <form
        className={styles.form}
        onSubmit={(event) => event.preventDefault()}
        noValidate
      >
        <TextField
          label="Title"
          required
          disabled={isBusy}
          placeholder="Three days in Cairo"
          error={errors.title?.message}
          hint={
            <span className={styles.counterRow}>
              <span>Keep it clear and descriptive.</span>
              <span className="num">
                {codePointLength(watchedTitle.trim())}/{TITLE_MAX}
              </span>
            </span>
          }
          {...register('title')}
        />

        <TextArea
          label="Story"
          required
          rows={10}
          disabled={isBusy}
          placeholder="Tell other travellers what made this trip memorable..."
          error={errors.body?.message}
          hint={
            <span className={styles.counterRow}>
              <span>Plain text up to 20,000 characters.</span>
              <span className="num">
                {codePointLength(watchedBody).toLocaleString('en')}/
                {BODY_MAX.toLocaleString('en')}
              </span>
            </span>
          }
          {...register('body')}
        />

        <Controller
          control={control}
          name="tags"
          render={({ field }) => (
            <TagInput
              value={field.value}
              onChange={field.onChange}
              error={errors.tags?.message}
              disabled={isBusy}
            />
          )}
        />

        <section aria-labelledby="images-heading" className={styles.fieldGroup}>
          <h2 id="images-heading" className="type-label">
            Images
          </h2>
          <ImageUploader
            label="Post images"
            images={uploaderImages}
            max={IMAGE_RULES.maxPerItem}
            upload={handleUploaderUpload}
            remove={handleUploaderRemove}
            disabled={isBusy}
            hint={
              postId === null && queuedImages.length > 0
                ? 'Images upload automatically when you save or publish.'
                : undefined
            }
          />
          {failedQueued.length > 0 && postId !== null && (
            <div className={styles.retryBox}>
              <ErrorBanner
                message={`Draft saved, but failed to upload: ${failedQueued
                  .map((item) => item.file.name)
                  .join(', ')}`}
              />
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  iconStart={RefreshCw}
                  loading={submittingAction === 'retry'}
                  disabled={isBusy}
                  onClick={() => void handleRetryFailedUploads()}
                >
                  Retry failed uploads
                </Button>
              </div>
            </div>
          )}
        </section>

        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            iconStart={Save}
            loading={submittingAction === 'draft'}
            disabled={isBusy}
            onClick={() => void submitWithStatus('draft')()}
          >
            Save draft
          </Button>
          <Button
            type="button"
            variant="primary"
            iconStart={Send}
            loading={submittingAction === 'published'}
            disabled={isBusy}
            onClick={() => void submitWithStatus('published')()}
          >
            {isAlreadyPublished ? 'Update' : 'Publish'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={dialogOpen}
        title="Leave without saving?"
        message="You have unsaved changes. If you leave now, your changes will be lost."
        confirmLabel="Leave page"
        cancelLabel="Stay"
        destructive
        onConfirm={confirmLeave}
        onCancel={cancelLeave}
      />
    </main>
  );
}
