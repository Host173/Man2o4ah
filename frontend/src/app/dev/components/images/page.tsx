import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { isApiError } from '@/lib/api/errors';
import { withQuery } from '@/lib/api/query';
import { serverFetch } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { isComponentPreviewEnabled } from '../preview-enabled';
import { ImagesDemo } from './images-demo';
import styles from '../page.module.css';

export const metadata: Metadata = {
  title: 'Image components',
  robots: { index: false, follow: false },
};

type Post = Schemas['PostResponseDto'];

const PAGE_SIZE = 50;
const MAX_PAGES = 10;

/**
 * The author's own posts include drafts; GET /posts/{id} answers 404 for a draft, so find the post here.
 * Newest first, so a post just created or changed is on page 1.
 */
async function findOwnPost(id: string): Promise<Post | null> {
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await serverFetch<Paginated<Post>>(
      withQuery('/posts/mine', { page, limit: PAGE_SIZE }),
    );
    const found = result.items.find((post) => post._id === id);
    if (found) return found;
    if (page >= result.totalPages) break;
  }
  return null;
}

export default async function ImagesPreviewPage({
  searchParams,
}: PageProps<'/dev/components/images'>) {
  if (!isComponentPreviewEnabled()) notFound();
  await requireUser();

  const { postId } = await searchParams;
  const id = typeof postId === 'string' && postId !== '' ? postId : null;

  let post: Post | null = null;
  if (id) {
    try {
      post = await findOwnPost(id);
    } catch (error) {
      // A malformed id is a 400 from the backend; either way there is no such post to show.
      if (!isApiError(error) || error.statusCode >= 500) throw error;
    }
    if (!post) notFound();
  }

  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">Image components</h1>
      <p className={`${styles.intro} type-body`}>
        <code>ImageUploader</code> and <code>ImageGallery</code> wired to one of
        your own posts. The second uploader is local only.
      </p>
      {post ? (
        <ImagesDemo
          postId={post._id}
          images={post.images.map((image, index) => ({
            id: image._id,
            url: image.url,
            alt: `Post image ${index + 1}`,
          }))}
        />
      ) : (
        <p className="type-body">Add ?postId=&lt;your draft post id&gt;</p>
      )}
    </main>
  );
}
