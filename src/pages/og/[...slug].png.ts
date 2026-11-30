/**
 * Share images, generated at build time: /og/<page>.png
 * Layout.astro points og:image and twitter:image at these.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { dirname, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { renderOgImage, type OgCard } from '../../lib/og';

/** The hero PNG on disk, from the post's `image:` frontmatter. */
function heroPath(filePath: string | undefined): string | undefined {
  if (!filePath) return undefined;
  const src = readFileSync(filePath, 'utf8');
  const rel = src.match(/^image:\s*["']?([^"'\n]+)/m)?.[1]?.trim();
  return rel ? resolve(dirname(filePath), rel) : undefined;
}

/**
 * How post cards look: 'hero' puts the post's hero image above the title,
 * 'text' is a plain title card with the date and description.
 */
const POST_STYLE = (process.env.OG_POST_STYLE as 'hero' | 'text' | undefined) ?? 'hero';

const dateLabel = (d: Date) =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export const getStaticPaths = (async () => {
  const posts = await getCollection('posts', (post) => post.data.draft !== true);
  const pages: { slug: string; card: OgCard }[] = [
    { slug: 'home', card: { title: 'Trevor Loula', eyebrow: 'Software engineer', description: 'Writing about agentic coding, security, and building things.', path: '/' } },
    { slug: 'blog', card: { title: 'Blog', eyebrow: 'trevorloula.com', description: 'Agentic coding, security, observability, and whatever else is on my mind.', path: '/blog/' } },
    { slug: 'projects', card: { title: 'Projects', eyebrow: 'trevorloula.com', description: 'Things I have built and am building.', path: '/projects/' } },
    ...posts.map((post) => ({
      slug: `blog/${post.id}`,
      card: {
        title: post.data.title,
        path: `/blog/${post.id}/`,
        ...(POST_STYLE === 'hero'
          ? { heroPath: heroPath(post.filePath) }
          : { eyebrow: `Blog · ${dateLabel(post.data.createdAt)}`, description: post.data.description }),
      },
    })),
  ];
  return pages.map(({ slug, card }) => ({ params: { slug }, props: { card } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOgImage(props.card as OgCard);
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
