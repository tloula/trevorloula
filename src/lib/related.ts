/**
 * Picks "Read next" posts for a blog post.
 *
 * Posts listed in a post's `related` frontmatter come first, in order. The
 * rest are ranked by shared tags (rarer tags count more, since "ai" is on most
 * posts) plus shared words in the title and description, with newer posts
 * winning ties. A post that shares nothing falls back to the newest posts.
 */
import type { CollectionEntry } from 'astro:content';

type Post = CollectionEntry<'posts'>;

const STOPWORDS = new Set(
  'about after again also always because been before being both could does doing done each even every from have here into just like made make more most much must need never only other over really same should some still such than that their them then there these they thing things this those through very want what when where which while will with without would your yours ai'.split(' '),
);

function keywords(post: Post): Set<string> {
  const text = `${post.data.title} ${post.data.description}`.toLowerCase();
  const words = text.match(/[a-z][a-z0-9-]+/g) ?? [];
  return new Set(
    words
      .filter((w) => w.length >= 4 && !STOPWORDS.has(w))
      // crude stemming so "review"/"reviews"/"reviewing" match
      .map((w) => w.replace(/(ing|ed|es|s)$/, '')),
  );
}

export function relatedPosts(post: Post, all: Post[], count = 3): Post[] {
  const others = all.filter((p) => p.id !== post.id && !p.data.draft);

  const tagCounts = new Map<string, number>();
  for (const p of all) for (const t of p.data.tags) tagCounts.set(t.id, (tagCounts.get(t.id) ?? 0) + 1);
  const tagWeight = (id: string) => Math.log(all.length / (tagCounts.get(id) ?? 1)) + 0.25;

  const myTags = new Set(post.data.tags.map((t) => t.id));
  const myWords = keywords(post);

  const scored = others.map((p) => {
    const tagScore = p.data.tags.filter((t) => myTags.has(t.id)).reduce((sum, t) => sum + tagWeight(t.id), 0);
    const theirWords = keywords(p);
    const wordScore = [...myWords].filter((w) => theirWords.has(w)).length;
    return { p, score: tagScore + wordScore * 0.75 };
  });

  scored.sort((a, b) => b.score - a.score || b.p.data.createdAt.getTime() - a.p.data.createdAt.getTime());

  const pinned = (post.data.related ?? [])
    .map((id) => others.find((p) => p.id === id))
    .filter((p): p is Post => Boolean(p));
  const rest = scored.filter((s) => s.score > 0 && !pinned.includes(s.p)).map((s) => s.p);
  // Posts with nothing in common with anything still get links: newest first.
  const newest = [...others].sort((a, b) => b.data.createdAt.getTime() - a.data.createdAt.getTime());
  const picks = [...pinned, ...rest];
  for (const p of newest) if (picks.length < count && !picks.includes(p)) picks.push(p);
  return picks.slice(0, count);
}
