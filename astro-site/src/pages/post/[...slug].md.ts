import type { APIRoute, GetStaticPaths } from 'astro';
import { getPublishedPosts, postPath, postSummary, type Post } from '../../lib/posts';
import newsletter from '../../components/newsletter-copy.md?raw';

export const getStaticPaths = (async () =>
  (await getPublishedPosts()).map(post => ({ params: { slug: post.slug }, props: { post } }))
) satisfies GetStaticPaths;

export const GET: APIRoute<{ post: Post }> = ({ props: { post }, site }) => {
  const summary = postSummary(post);
  // A JSON string is a valid YAML double-quoted scalar.
  const header = [
    '---',
    `title: ${JSON.stringify(post.data.title)}`,
    ...(summary ? [`description: ${JSON.stringify(summary)}`] : []),
    `author: ${JSON.stringify(post.data.author)}`,
    `date: ${post.data.date.toISOString().slice(0, 10)}`,
    `canonical: ${post.data.canonical ?? new URL(postPath(post), site).href}`,
    '---',
  ].join('\n');

  return new Response(`${header}\n\n${post.body.trim()}\n\n## Metacortex Engineer by email\n\n${newsletter}`, {
    headers: { 'content-type': 'text/markdown; charset=utf-8' },
  });
};
