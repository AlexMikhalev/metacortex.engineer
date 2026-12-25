import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = CollectionEntry<'post'>;

/** Published posts, newest first. The slug breaks ties, so the order does not depend on the build host. */
export async function getPublishedPosts(): Promise<Post[]> {
  const posts = await getCollection('post', ({ data }) => !data.draft);
  return posts.sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf() || (a.slug < b.slug ? -1 : 1),
  );
}

export const postSummary = (post: Post): string => post.data.description || post.data.subtitle || '';

export const postPath = (post: Post): string => `/post/${post.slug}/`;

export const postMarkdownPath = (post: Post): string => `/post/${post.slug}.md`;

/** UTC, so a post keeps its date whatever the timezone of the build host. */
export const formatDate = (date: Date): string =>
  date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
