import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostEditor } from '@/components/blog/post-editor';
import { serverFetch } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Edit post | Voyara',
  robots: { index: false, follow: false },
};

const MAX_BACKEND_LIMIT = 50;

async function findOwnPost(
  postId: string,
  userId: string,
): Promise<Schemas['PostResponseDto'] | null> {
  let page = 1;
  let totalPages = 1;

  do {
    const result = await serverFetch<Schemas['PaginatedPostResponseDto']>(
      `/posts/mine?page=${page}&limit=${MAX_BACKEND_LIMIT}`,
    );
    const match = result.items.find(
      (item) => item._id === postId && item.authorId === userId,
    );
    if (match) return match;
    if (result.items.length === 0) break;
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);

  return null;
}

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const me = await requireUser();
  if (me.role !== 'user') {
    notFound();
  }

  const { id } = await params;
  const post = await findOwnPost(id, me._id);
  if (!post) {
    notFound();
  }

  return <PostEditor mode="edit" post={post} />;
}
