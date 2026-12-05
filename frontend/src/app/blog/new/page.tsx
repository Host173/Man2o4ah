import type { Metadata } from 'next';
import { PostEditor } from '@/components/blog/post-editor';
import { requireRole } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'New post | Voyara',
  robots: { index: false, follow: false },
};

export default async function NewPostPage() {
  await requireRole('user');
  return <PostEditor mode="create" />;
}
