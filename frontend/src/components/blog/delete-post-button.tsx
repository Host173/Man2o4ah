'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { apiFetch } from '@/lib/api/client';
import { isApiError } from '@/lib/api/errors';
import { revalidateDeletedPost } from '@/app/blog/mine/actions';
import { myPostsHref, type PostStatusFilter } from './my-posts';

export type DeletePostButtonProps = {
  postId: string;
  postTitle: string;
  page: number;
  itemsOnPage: number;
  status?: PostStatusFilter;
};

export function DeletePostButton({
  postId,
  postTitle,
  page,
  itemsOnPage,
  status,
}: DeletePostButtonProps) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const inFlightRef = useRef(false);

  const navigateAfterRemoval = () => {
    if (page > 1 && itemsOnPage === 1) {
      router.push(myPostsHref({ status, page: page - 1 }));
    }
    router.refresh();
  };

  const handleConfirm = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setPending(true);

    try {
      await apiFetch<void>(`/posts/${encodeURIComponent(postId)}`, {
        method: 'DELETE',
      });
      try {
        await revalidateDeletedPost(postId);
      } catch {
        // Non-fatal: the post is already deleted; local view still refreshes.
      }
      setOpen(false);
      toast.success('Post deleted');
      navigateAfterRemoval();
    } catch (error) {
      setOpen(false);
      if (isApiError(error)) {
        toast.error(error.message);
        if (error.statusCode === 404) {
          navigateAfterRemoval();
        }
      } else {
        toast.error('Could not delete post. Please try again.');
      }
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  };

  return (
    <>
      <Button
        variant="secondary"
        iconStart={Trash2}
        aria-label={`Delete post: ${postTitle}`}
        onClick={() => setOpen(true)}
        disabled={pending}
      >
        Delete
      </Button>
      <ConfirmDialog
        open={open}
        title="Delete post?"
        message={
          <>
            Are you sure you want to delete &ldquo;{postTitle}&rdquo;? This
            cannot be undone.
          </>
        }
        confirmLabel="Delete post"
        destructive
        loading={pending}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!pending) setOpen(false);
        }}
      />
    </>
  );
}
