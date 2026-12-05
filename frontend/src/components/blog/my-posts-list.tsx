import { Heart, MessageSquare, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { StatusBadge } from '@/components/ui/status-badge';
import { TextLink } from '@/components/ui/text-link';
import { DeletePostButton } from './delete-post-button';
import {
  formatPostDate,
  postDisplayDate,
  type MyPost,
  type PostStatusFilter,
} from './my-posts';
import styles from './my-posts.module.css';

export type MyPostsListProps = {
  posts: MyPost[];
  page: number;
  status?: PostStatusFilter;
};

export function MyPostsList({ posts, page, status }: MyPostsListProps) {
  return (
    <ul className={styles.list}>
      {posts.map((post) => {
        const displayDate = postDisplayDate(post);
        const isPublished = post.status === 'published';

        return (
          <li key={post._id} className={styles.card}>
            <div className={styles.cardBody}>
              <div className={styles.titleRow}>
                <StatusBadge
                  tone={isPublished ? 'success' : 'neutral'}
                  label={isPublished ? 'Published' : 'Draft'}
                />
                <h2 className={`${styles.title} type-card-title`}>
                  {isPublished ? (
                    <TextLink
                      href={`/blog/${post._id}`}
                      prefetch={false}
                      className={styles.titleLink}
                    >
                      {post.title}
                    </TextLink>
                  ) : (
                    <span className={styles.titleText}>{post.title}</span>
                  )}
                </h2>
              </div>

              <div className={`${styles.meta} type-body-sm`}>
                <span>
                  {displayDate.label}{' '}
                  <time dateTime={displayDate.iso}>
                    {formatPostDate(displayDate.iso)}
                  </time>
                </span>
                <span className={styles.statItem}>
                  <Icon icon={Heart} size={16} />
                  <span className="num">{post.likeCount}</span>{' '}
                  {post.likeCount === 1 ? 'like' : 'likes'}
                </span>
                <span className={styles.statItem}>
                  <Icon icon={MessageSquare} size={16} />
                  <span className="num">{post.commentCount}</span>{' '}
                  {post.commentCount === 1 ? 'comment' : 'comments'}
                </span>
              </div>
            </div>

            <div className={styles.actions}>
              <Button
                variant="secondary"
                iconStart={Pencil}
                href={`/blog/${post._id}/edit`}
                prefetch={false}
                aria-label={`Edit post: ${post.title}`}
              >
                Edit
              </Button>
              <DeletePostButton
                postId={post._id}
                postTitle={post.title}
                page={page}
                itemsOnPage={posts.length}
                status={status}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
