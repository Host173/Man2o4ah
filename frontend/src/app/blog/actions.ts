'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';

const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

/** Revalidates public post and author ISR pages after creating, publishing, or updating a post. */
export async function revalidatePostPaths(postId: string): Promise<void> {
  const me = await requireRole('user');
  if (!OBJECT_ID_RE.test(postId)) {
    throw new Error('Invalid post ID');
  }
  revalidatePath(`/blog/${postId}`);
  revalidatePath(`/authors/${me._id}`);
}
