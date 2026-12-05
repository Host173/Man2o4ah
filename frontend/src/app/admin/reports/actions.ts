'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/lib/auth';
import type { ReportTargetType } from '@/components/admin/reports';

const OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

/**
 * Revalidates ISR-cached public pages after hiding or deleting reported content (frontend.md §6).
 * Hotels (`/hotels/[id]`) are dynamic SSR, and comments/reviews do not carry parent IDs in reports.
 */
export async function revalidateModeratedContent({
  targetType,
  targetId,
  authorId,
}: {
  targetType: ReportTargetType;
  targetId: string;
  authorId?: string;
}): Promise<void> {
  await requireRole('admin');
  if (!OBJECT_ID_RE.test(targetId)) {
    throw new Error('Invalid content ID');
  }

  if (targetType === 'post') {
    revalidatePath(`/blog/${targetId}`);
    if (authorId && OBJECT_ID_RE.test(authorId)) {
      revalidatePath(`/authors/${authorId}`);
    }
    return;
  }

  if (targetType === 'itinerary') {
    revalidatePath(`/explore/${targetId}`);
    if (authorId && OBJECT_ID_RE.test(authorId)) {
      revalidatePath(`/authors/${authorId}`);
    }
  }
}
