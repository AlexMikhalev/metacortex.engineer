import type { APIRoute } from 'astro';
import book from '../data/book.json';
import mind from '../data/mind-management.json';
import projects from '../data/projects.json';
import social from '../data/social.json';
import { getPublishedPosts, postMarkdownPath, postSummary } from '../lib/posts';

const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();

const item = (name: string, url: string | undefined, description: string) => {
  const label = url ? `[${name.replace(/[[\]]/g, '\\$&')}](${url})` : `**${name}**`;
  return description ? `- ${label}: ${oneLine(description)}` : `- ${label}`;
};

export const GET: APIRoute = async ({ site }) => {
  const url = (path: string) => new URL(path, site).href;
  const posts = await getPublishedPosts();

  const body = `# metacortex.engineer

> Dr Alexander Mikhalev - Managing Partner, CTO and Head of AI, Zestic AI

I combine technology direction with hands-on Rust, Python and TypeScript engineering. I lead the Terraphim AI privacy-preserving ecosystem and autonomous delivery infrastructure, alongside client architecture at Zestic AI. I am the author of ${book.title}: ${book.subtitle} (${book.year}).

**Skills**

- AI & Data Science: NLP, Machine Learning, Knowledge Graphs, Deep Learning
- Systems: Distributed Systems, Redis, Enterprise Architecture, Cyber-Physical Systems
- Languages: Python, Rust, Graph Databases, VR/AR Development
- Specialisations: Data Privacy, Synthetic Data, AI Ethics, Sensor Networks

**Technical stack**

This site is built with Astro 5.x, deployed on Cloudflare R2 via a Worker router. No frameworks, vanilla CSS only.

## Core Projects

${projects.map(project => item(project.title, project.url, project.description)).join('\n')}

## Books

${item(mind.title, mind.url, mind.description)}

${item(`${book.title}: ${book.subtitle}`, url('/#book'), `${book.status}. ${book.description}`)}
${book.links.map(link => item(link.label, link.url, '')).join('\n')}

## Site

${[
  item('Blog', url('/post/'), 'Articles on AI, NLP, Redis, knowledge graphs, systems engineering'),
  item('RSS feed', url('/rss.xml'), 'The same articles as a feed'),
  item('Talks', url('/talks/'), 'Conference presentations (EuroPython, RedisConf, INCOSE)'),
  item('Publications', url('/publications/'), 'Patent and academic publications'),
  item('Awards', url('/competitions/'), 'Competition results and awards'),
  item('CV', url('/cv/'), 'Curriculum vitae'),
  item('CV as JSON-LD', url('/cv/cv.jsonld'), 'Machine-readable curriculum vitae'),
  item('Projects as JSON', url('/projects.json'), 'Machine-readable copy of the project list above'),
].join('\n')}

## Posts

Each link opens the Markdown version of the post, newest first.

${posts.map(post => item(post.data.title, url(postMarkdownPath(post)), postSummary(post))).join('\n')}

## Contact

${item('LinkedIn', social.linkedin, '')}
${item('GitHub', social.github, '')}
`;

  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
