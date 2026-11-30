/**
 * Builds the 1200x630 social share (Open Graph) images at build time.
 *
 * The card mirrors the site: black page, the faint "trevor loula" letter
 * backdrop, a near-black card with a visible #2a2a2a border, sharp corners,
 * the white-box Geist Mono title used on post headers, and the purple >_ mark.
 * Posts with a hero image show it above the title, the same way the post
 * header does.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';

const WIDTH = 1200;
const HEIGHT = 630;
const PURPLE = '#8c5cf5';
const PURPLE_LIGHT = '#a277ff';

const fontDir = resolve('src/assets/og');
const font = (file: string) => readFileSync(resolve(fontDir, file));
const fonts = [
  { name: 'Geist', data: font('Geist-Regular.ttf'), weight: 400 as const, style: 'normal' as const },
  { name: 'Geist', data: font('Geist-SemiBold.ttf'), weight: 600 as const, style: 'normal' as const },
  { name: 'Geist Mono', data: font('GeistMono-Regular.ttf'), weight: 400 as const, style: 'normal' as const },
  { name: 'Geist Mono', data: font('GeistMono-SemiBold.ttf'), weight: 600 as const, style: 'normal' as const },
  { name: 'Geist Mono', data: font('GeistMono-Bold.ttf'), weight: 700 as const, style: 'normal' as const },
];

export interface OgCard {
  title: string;
  /** Small mono label above the title, e.g. "Blog" or a date. */
  eyebrow?: string;
  description?: string;
  /** Path to a hero image on disk (e.g. a post's 1920x1080 PNG). */
  heroPath?: string;
  /** Path shown after the domain in the footer, e.g. "/blog/design-docs/". */
  path?: string;
}

// Tiny element helper so the layout reads like JSX without a JSX runtime.
type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: unknown[]): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children: children.length === 1 ? children[0] : children },
});

/** Geist Mono glyphs are 0.6em wide, so wrapping can be exact. */
function wrapMono(text: string, fontSize: number, maxWidth: number): string[] {
  const maxChars = Math.floor(maxWidth / (fontSize * 0.6));
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Biggest title size that fits in `maxLines` lines. */
function fitTitle(title: string, maxWidth: number, sizes: number[], maxLines: number) {
  for (const size of sizes) {
    const lines = wrapMono(title, size, maxWidth);
    if (lines.length <= maxLines) return { size, lines };
  }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrapMono(title, size, maxWidth) };
}

/** The site's background: rows of faint "trevor loula" in Geist Mono. */
function backdrop(): Node {
  const row = 'trevor loula '.repeat(12);
  const rows = Array.from({ length: 22 }, (_, i) =>
    h('div', { fontFamily: 'Geist Mono', fontSize: 26, lineHeight: '30px', color: '#141414', whiteSpace: 'nowrap' }, row),
  );
  return h('div', { position: 'absolute', top: -6, left: -10, flexDirection: 'column' }, ...rows);
}

function promptMark(size: number): Node {
  return h(
    'div',
    {
      width: size,
      height: size,
      background: '#000',
      border: '1px solid #2a2a2a',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'Geist Mono',
      fontWeight: 700,
      fontSize: size * 0.46,
      color: PURPLE_LIGHT,
    },
    '>_',
  );
}

function titleBlock(lines: string[], size: number): Node {
  return h(
    'div',
    { flexDirection: 'column', alignItems: 'flex-start' },
    ...lines.map((line) =>
      h(
        'div',
        {
          background: '#fff',
          color: '#000',
          fontFamily: 'Geist Mono',
          fontWeight: 700,
          fontSize: size,
          lineHeight: 1.18,
          padding: `0 ${Math.round(size * 0.3)}px`,
        },
        line,
      ),
    ),
  );
}

function footer(path?: string): Node {
  return h(
    'div',
    { alignItems: 'center', justifyContent: 'space-between', width: '100%' },
    h(
      'div',
      { alignItems: 'center', gap: 16 },
      promptMark(44),
      h('div', { fontFamily: 'Geist Mono', fontWeight: 700, fontSize: 26, color: '#fff' }, 'Trevor Loula'),
    ),
    h(
      'div',
      { fontFamily: 'Geist Mono', fontSize: 22, color: '#8a8a8a' },
      'trevorloula.com',
      h('span', { color: PURPLE_LIGHT }, path && path !== '/' ? path.replace(/\/$/, '') : ''),
    ),
  );
}

async function heroDataUri(path: string, width: number, height: number): Promise<string> {
  const buf = await sharp(path).resize(width, height, { fit: 'cover', position: 'top' }).jpeg({ quality: 82 }).toBuffer();
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

export async function renderOgImage(card: OgCard): Promise<Buffer> {
  const pad = 36; // outer gap between page edge and card
  const inner = 48; // card padding
  const contentWidth = WIDTH - pad * 2 - inner * 2;

  let body: Node;
  if (card.heroPath) {
    // Hero on top, title overlapping its bottom edge like the post header.
    const { size, lines } = fitTitle(card.title, contentWidth - 40, [44, 38, 32], 2);
    // Leave room for a second title line above the footer.
    const heroH = 350 - Math.round((lines.length - 1) * size * 1.18);
    const hero = await heroDataUri(card.heroPath, contentWidth, heroH);
    body = h(
      'div',
      { flexDirection: 'column', width: '100%', flexGrow: 1 },
      h(
        'div',
        { position: 'relative', width: contentWidth, height: heroH, border: '1px solid #2a2a2a', boxShadow: `0 0 40px rgba(140,92,245,0.25)` },
        { type: 'img', props: { src: hero, width: contentWidth, height: heroH, style: { width: contentWidth, height: heroH, objectFit: 'cover' } } },
      ),
      h('div', { marginTop: -Math.round(size * 0.6 * 1), marginLeft: 20 }, titleBlock(lines, size)),
      h('div', { flexGrow: 1 }),
      footer(card.path),
    );
  } else {
    const { size, lines } = fitTitle(card.title, contentWidth, [64, 56, 48, 42], 3);
    body = h(
      'div',
      { flexDirection: 'column', width: '100%', flexGrow: 1 },
      card.eyebrow
        ? h('div', { fontFamily: 'Geist Mono', fontSize: 24, color: PURPLE_LIGHT, marginBottom: 28 }, card.eyebrow)
        : h('div', {}),
      titleBlock(lines, size),
      card.description
        ? h('div', { fontFamily: 'Geist', fontSize: 30, lineHeight: 1.4, color: '#c7c7c7', marginTop: 32, maxWidth: contentWidth }, card.description)
        : h('div', {}),
      h('div', { flexGrow: 1 }),
      footer(card.path),
    );
  }

  const tree = h(
    'div',
    { width: WIDTH, height: HEIGHT, background: '#000', position: 'relative', padding: pad },
    backdrop(),
    h(
      'div',
      {
        width: '100%',
        height: '100%',
        background: '#0a0a0a',
        border: '1px solid #2a2a2a',
        borderTop: `3px solid ${PURPLE}`,
        padding: inner,
        paddingBottom: 36,
        position: 'relative',
      },
      body,
    ),
  );

  const svg = await satori(tree as never, { width: WIDTH, height: HEIGHT, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: WIDTH } }).render().asPng();
}
