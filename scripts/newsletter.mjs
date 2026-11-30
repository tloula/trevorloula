// Emails subscribers when a new blog post goes live, through the MailerLite API.
// Runs in the deploy workflow after GitHub Pages has the new build.
//
// Usage: node scripts/newsletter.mjs <dist-dir> [--check]
//   --check  Only proves the MailerLite account can do this: creates a draft
//            campaign with the newest post, then deletes it. Sends nothing.
//
// Env:
//   MAILERLITE_API_KEY   (secret, required)  MailerLite > Integrations > API
//   NEWSLETTER_FROM      (variable, required) sender address on a domain verified in MailerLite
//   NEWSLETTER_FROM_NAME (variable, optional) defaults to "Trevor Loula"
//   NEWSLETTER_GROUP_ID  (variable, optional) only email this group; otherwise all active subscribers
//   NEWSLETTER_MODE      (variable, optional) "send" (default) or "draft" to leave campaigns for review
//
// Never resending: a post is only emailed when
//   1. its URL is not in scripts/newsletter-baseline.json (posts from before email existed),
//   2. it was published within the last 14 days, and
//   3. MailerLite has no campaign named "New post: <slug>" yet (MailerLite is the record of what was sent).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const API = process.env.MAILERLITE_API_URL || 'https://connect.mailerlite.com/api';
const MAX_AGE_DAYS = 14;
const MAX_PER_RUN = 2;

const dist = process.argv[2] ?? 'dist';
const check = process.argv.includes('--check');
const key = process.env.MAILERLITE_API_KEY;
const from = process.env.NEWSLETTER_FROM;
const fromName = process.env.NEWSLETTER_FROM_NAME || 'Trevor Loula';
const groupId = process.env.NEWSLETTER_GROUP_ID;
const mode = process.env.NEWSLETTER_MODE === 'draft' ? 'draft' : 'send';

if (!key || !from) {
  console.log('::notice::Newsletter not set up yet (MAILERLITE_API_KEY secret or NEWSLETTER_FROM variable missing). Skipping.');
  process.exit(0);
}

async function ml(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`MailerLite ${method} ${path} -> ${res.status}: ${text}`);
  return text ? JSON.parse(text) : {};
}

const decode = (s) =>
  s.replace(/^<!\[CDATA\[|\]\]>$/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Posts as published, from the built RSS feed (drafts are already left out of it).
const rss = readFileSync(join(dist, 'rss.xml'), 'utf8');
const posts = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
  const tag = (name) => item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1];
  const link = decode(tag('link') ?? '');
  return {
    title: decode(tag('title') ?? ''),
    description: decode(tag('description') ?? ''),
    link,
    slug: link.replace(/\/$/, '').split('/').pop(),
    date: new Date(tag('pubDate') ?? 0),
    image: item.match(/<media:content url="([^"]+)"/)?.[1],
  };
});

function emailHtml(post) {
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(post.title)}</title></head>
<body style="margin:0;padding:0;background:#f4f4f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e4e7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#18181b;">
  <tr><td style="padding:20px 24px;border-bottom:1px solid #e4e4e7;font-size:14px;color:#71717a;">New post from <a href="https://trevorloula.com/" style="color:#8c5cf5;text-decoration:none;font-weight:600;">Trevor Loula</a></td></tr>
  ${post.image ? `<tr><td><a href="${esc(post.link)}"><img src="${esc(post.image)}" width="560" alt="" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>` : ''}
  <tr><td style="padding:24px;">
    <h1 style="margin:0 0 12px;font-size:24px;line-height:1.3;"><a href="${esc(post.link)}" style="color:#18181b;text-decoration:none;">${esc(post.title)}</a></h1>
    <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#3f3f46;">${esc(post.description)}</p>
    <a href="${esc(post.link)}" style="display:inline-block;padding:12px 20px;background:#8c5cf5;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;">Read the post</a>
  </td></tr>
  <tr><td style="padding:16px 24px;border-top:1px solid #e4e4e7;font-size:12px;line-height:1.5;color:#71717a;">
    You're getting this because you subscribed to new posts on trevorloula.com.
    <a href="{$unsubscribe}" style="color:#71717a;">Unsubscribe</a>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

async function createCampaign(post, name) {
  const body = {
    name,
    type: 'regular',
    emails: [{ subject: post.title, from_name: fromName, from, content: emailHtml(post) }],
  };
  if (groupId) body.groups = [groupId];
  return (await ml('POST', '/campaigns', body)).data;
}

async function existingCampaigns() {
  const names = new Map();
  for (const status of ['sent', 'ready', 'draft']) {
    let page = 1;
    while (true) {
      const res = await ml('GET', `/campaigns?filter[status]=${status}&limit=100&page=${page}`);
      for (const c of res.data ?? []) names.set(c.name, c);
      if (!res.meta || page >= (res.meta.last_page ?? 1)) break;
      page++;
    }
  }
  return names;
}

if (check) {
  const post = posts[0];
  const c = await createCampaign(post, `Setup check (safe to delete) ${new Date().toISOString()}`);
  console.log(`Created draft campaign ${c.id} with custom HTML for "${post.title}". The account can create campaigns by API.`);
  await ml('DELETE', `/campaigns/${c.id}`);
  console.log('Deleted it again. Nothing was sent.');
  process.exit(0);
}

const baseline = new Set(JSON.parse(readFileSync(new URL('./newsletter-baseline.json', import.meta.url), 'utf8')).posts);
const cutoff = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
const candidates = posts
  .filter((p) => !baseline.has(p.link) && p.date.getTime() >= cutoff)
  .sort((a, b) => a.date - b.date);

if (candidates.length === 0) {
  console.log('No new posts to email.');
  process.exit(0);
}

const campaigns = await existingCampaigns();
const todo = candidates.filter((p) => {
  const c = campaigns.get(`New post: ${p.slug}`);
  // A draft we created earlier but failed to send gets sent now; anything else was already handled.
  return !c || (c.status === 'draft' && mode === 'send');
});

if (todo.length > MAX_PER_RUN) {
  console.log(`::warning::${todo.length} posts look new; only emailing the ${MAX_PER_RUN} newest. Check scripts/newsletter-baseline.json if that's wrong.`);
  todo.splice(0, todo.length - MAX_PER_RUN);
}

for (const post of todo) {
  const name = `New post: ${post.slug}`;
  const campaign = campaigns.get(name) ?? (await createCampaign(post, name));
  if (mode === 'draft') {
    console.log(`Created draft campaign "${name}" (${campaign.id}). Send it from MailerLite when ready.`);
    continue;
  }
  await ml('POST', `/campaigns/${campaign.id}/schedule`, { delivery: 'instant' });
  console.log(`Emailed subscribers about "${post.title}" (${post.link}).`);
}
if (todo.length === 0) console.log('New posts were already emailed. Nothing to do.');
