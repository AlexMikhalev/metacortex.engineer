// Reads the real build output. Run `bun run build` first.
import { describe, expect, test } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const site = 'https://metacortex.engineer';
const dist = join(import.meta.dir, '..', 'dist');
const files = (readdirSync(dist, { recursive: true }) as string[]).sort();
const read = (path: string) => readFileSync(join(dist, path), 'utf8');

const isRedirect = (html: string) => html.includes('http-equiv="refresh"');
const pages = files.filter(f => f.endsWith('.html') && !isRedirect(read(f)));
const listedPosts = [...read('post/index.html').matchAll(/<a href="\/post\/([^"]+)\/"/g)].map(m => m[1]);
// post/index.md is the Markdown version of the blog listing, not of a post.
const markdownPosts = files
  .filter(f => f.startsWith('post/') && f.endsWith('.md') && f !== 'post/index.md')
  .map(f => f.slice(5, -3));

/** The file that a same-site URL is served from. */
const target = (url: string) => {
  const path = decodeURIComponent(new URL(url).pathname).slice(1);
  return path === '' || path.endsWith('/') ? `${path}index.html` : path;
};

describe('access', () => {
  test('every page has exactly one main landmark', () => {
    expect(pages.length).toBeGreaterThan(60);
    expect(pages.filter(p => read(p).match(/<main[\s>]/g)?.length !== 1)).toEqual([]);
  });

  test('secondary text meets WCAG AA on both page backgrounds', () => {
    const css = readFileSync(join(import.meta.dir, '../src/styles/global.css'), 'utf8');
    const colour = (name: string) => css.match(new RegExp(`--${name}: #([0-9a-f]{6});`))![1];
    const luminance = (hex: string) => {
      const [r, g, b] = [0, 2, 4]
        .map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    for (const background of ['off-white', 'white']) {
      const ratio = (luminance(colour(background)) + 0.05) / (luminance(colour('primary-gray')) + 0.05);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('Markdown posts', () => {
  test('every listed post has a Markdown version, and nothing else has', () => {
    expect(listedPosts.length).toBeGreaterThan(0);
    expect(markdownPosts).toEqual([...listedPosts].sort());
  });

  test('each post declares its Markdown version and names a canonical page', () => {
    for (const slug of listedPosts) {
      const html = read(`post/${slug}/index.html`);
      expect(html).toContain(`<link rel="alternate" type="text/markdown" href="${site}/post/${slug}.md">`);
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)![1];
      const [, header, body] = read(`post/${slug}.md`).match(/^---\n([\s\S]*?)\n---\n\n([\s\S]+)$/)!;
      expect(header).toContain(`canonical: ${canonical}`);
      expect(body.split('## Metacortex Engineer by email')[0].trim().length).toBeGreaterThan(0);
    }
  });

  test('the sitemap lists no Markdown file', () => {
    expect(read('sitemap-0.xml')).not.toContain('.md<');
  });
});

describe('llms.txt', () => {
  const text = read('llms.txt');
  const links = [...text.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map(m => m[1]);

  test('has no bare URL', () => {
    expect(text.replace(/\]\(https?:\/\/[^)]+\)/g, ']')).not.toMatch(/https?:\/\//);
  });

  test('links every post', () => {
    expect(links.filter(l => l.startsWith(`${site}/post/`) && l.endsWith('.md') && l !== `${site}/post/index.md`))
      .toEqual(listedPosts.map(slug => `${site}/post/${slug}.md`));
  });

  test('every same-site link points to a built file', () => {
    const sameSite = links.filter(l => l.startsWith(site));
    expect(sameSite.length).toBeGreaterThan(listedPosts.length);
    expect(sameSite.filter(l => !existsSync(join(dist, target(l))))).toEqual([]);
  });
});

test('every image and CV file that a page uses is in the build', () => {
  const used = pages.flatMap(p => [...read(p).matchAll(/(?:src|href)="(\/(?:img|cv)\/[^"#?]*)/g)].map(m => m[1]));
  expect(used.length).toBeGreaterThan(0);
  expect([...new Set(used)].filter(path => !existsSync(join(dist, target(`${site}${path}`))))).toEqual([]);
});

test('the home page shows the five newest posts', () => {
  const section = read('index.html').match(/<section id="writing">([\s\S]*?)<\/section>/)![1];
  const shown = [...section.matchAll(/<a href="\/post\/([^"]+)\/"/g)].map(m => m[1]);
  expect(shown).toEqual(listedPosts.slice(0, 5));
});

test('both books are reachable and the article links to the direct edition', () => {
  const books = read('index.html').split('<section id="book">')[1].split('</section>')[0];
  const store = 'https://terraphim-skills.md/books/mind-management-ai/';
  const article = '/post/mind-management-ai/';
  expect(books).toContain(`href="${store}"`);
  expect(books).toContain(`href="${article}"`);
  expect(books).toContain('https://www.amazon.co.uk/dp/B0HMZBWH5Q');
  expect(books).toContain('https://www.amazon.com/dp/B0HMZBWH5Q');
  expect(read('post/mind-management-ai/index.html')).toContain(`href="${store}"`);
  expect(read('post/mind-management-ai.md')).toContain(store);
  expect(read('llms.txt')).toContain(store);
  expect(read('rss.xml')).toContain(site + article);
  expect(read('sitemap-0.xml')).toContain(site + article);
});

test('the writing section, blog and each published article offer both personal newsletters', () => {
  const routes = ['index.html', 'post/index.html', ...listedPosts.map(slug => `post/${slug}/index.html`)];
  expect(routes).toContain('post/mind-management-ai/index.html');
  for (const path of routes) {
    const html = read(path);
    expect(html.match(/id="newsletter-title"/g)).toHaveLength(1);
    const newsletter = html.match(/<aside[^>]*aria-labelledby="newsletter-title"[^>]*>([\s\S]*?)<\/aside>/)?.[1] ?? '';
    const subscriptions = [
      'https://alexmikhalev.substack.com/subscribe',
      'https://metacortexengineer.beehiiv.com/subscribe',
    ];
    expect([...newsletter.matchAll(/href="([^"]+)"/g)].map(m => m[1])).toEqual(subscriptions);
    const md = read(path === 'index.html' || path === 'post/index.html'
      ? path.replace('.html', '.md')
      : path.replace('/index.html', '.md'));
    for (const url of subscriptions) expect(md).toContain(url);
  }
});
