import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPublishedPosts, postPath, postSummary } from '../lib/posts';

export async function GET(context: APIContext) {
  const posts = await getPublishedPosts();

  return rss({
    title: 'Metacortex Engineer',
    description: 'Science, Artificial Intelligence and Engineering by Dr Alexander Mikhalev',
    site: context.site!,
    items: posts.map(post => ({
      title: post.data.title,
      pubDate: post.data.date,
      description: postSummary(post),
      link: postPath(post),
    })),
    customData: `<language>en-gb</language>`,
  });
}
