/**
 * "The Engineers Who See the Big Picture": a map of a platform's parts, mostly dark.
 * What you know starts at one box and keeps spreading outward until the whole map is lit.
 */
import {
  MONO, P, SANS,
  clear, loopAlpha, rr, seg,
  type HeroFactory,
} from './kit';

const LOOP = 14;
const CX = 960;
const ME = 'Control plane API';

// [label, x, y], hand placed so everything stays above the post title box.
// Control side up top, runtime and traffic below.
const NODES: [string, number, number][] = [
  [ME, CX, 300],
  ['Frontend', 700, 120], ['CLI', 1220, 120], ['Git integration', 290, 250], ['Auth / SSO', 600, 330],
  ['Database', 1330, 300], ['Quotas', 1600, 110], ['Billing', 1790, 250], ['Usage metering', 1640, 410],
  ['Deploy pipeline', 760, 480], ['Build service', 430, 460], ['Container registry', 280, 620],
  ['Data plane', 960, 640], ['Sandbox', 1300, 620], ['Secrets', 1330, 460], ['Storage', 1560, 600],
  ['Autoscaler', 760, 800], ['Health checks', 420, 800], ['Metrics', 1060, 800], ['Logs', 1320, 800],
  ['Load balancer', 1560, 790], ['Edge proxy', 1790, 680], ['Custom domains', 1770, 530], ['TLS certs', 1810, 820],
];

// Real relationships between the parts.
const LINKS: [string, string][] = [
  ['Frontend', ME], ['CLI', ME], [ME, 'Auth / SSO'], [ME, 'Database'], [ME, 'Quotas'], [ME, 'Secrets'],
  [ME, 'Deploy pipeline'], ['Git integration', 'Deploy pipeline'], ['Deploy pipeline', 'Build service'],
  ['Build service', 'Container registry'], ['Container registry', 'Data plane'], ['Deploy pipeline', 'Data plane'],
  ['Data plane', 'Sandbox'], ['Secrets', 'Sandbox'], ['Storage', 'Sandbox'], ['Sandbox', 'Usage metering'],
  ['Usage metering', 'Billing'], ['Autoscaler', 'Data plane'], ['Metrics', 'Autoscaler'], ['Sandbox', 'Metrics'],
  ['Sandbox', 'Logs'], ['Health checks', 'Data plane'], ['Load balancer', 'Sandbox'], ['Edge proxy', 'Load balancer'],
  ['Custom domains', 'Edge proxy'], ['TLS certs', 'Edge proxy'],
];

const bigpicture: HeroFactory = (ctx) => {
  const idx = new Map(NODES.map(([s], i) => [s, i]));
  const edges = LINKS.map(([a, b]) => [idx.get(a)!, idx.get(b)!] as [number, number]);
  // Knowledge spreads along the links: hops from you, nudged by distance so neighbors light one by one.
  const hops = NODES.map(() => Infinity);
  hops[0] = 0;
  for (let changed = true; changed;) {
    changed = false;
    for (const [i, j] of edges) {
      if (hops[i] + 1 < hops[j]) { hops[j] = hops[i] + 1; changed = true; }
      if (hops[j] + 1 < hops[i]) { hops[i] = hops[j] + 1; changed = true; }
    }
  }
  const raw = NODES.map((n, i) => hops[i] + Math.hypot(n[1] - NODES[0][1], n[2] - NODES[0][2]) / 2000);
  const far = Math.max(...raw);
  const reach = raw.map((r) => r / far);

  ctx.font = `22px ${SANS}`;
  const widths = NODES.map(([s]) => ctx.measureText(s).width + 44);

  /** How lit a node is at time t, 0..1. The lit area grows outward over the loop. */
  const radius = (t: number) => .05 + 1.1 * seg(t, .8, 10.5);
  const lit = (i: number, t: number) => i === 0 ? 1 : seg(radius(t) - reach[i], 0, .08);

  function draw(t: number) {
    clear(ctx);
    const base = loopAlpha(t, LOOP, .4, 1);
    ctx.globalAlpha = base;
    const r = radius(t);

    // Soft glow around what's known.
    const gr = 200 + r * 1100;
    const g = ctx.createRadialGradient(CX, NODES[0][2], 0, CX, NODES[0][2], gr);
    g.addColorStop(0, `rgba(${P},.13)`);
    g.addColorStop(1, `rgba(${P},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1920, 1080);

    for (const [i, j] of edges) {
      const a = NODES[i], b = NODES[j];
      const l = Math.min(lit(i, t), lit(j, t));
      ctx.beginPath(); ctx.moveTo(a[1], a[2]); ctx.lineTo(b[1], b[2]);
      ctx.strokeStyle = '#1e1e1e'; ctx.lineWidth = 2; ctx.stroke();
      if (l > 0) {
        ctx.strokeStyle = `rgba(${P},${.6 * l})`;
        ctx.stroke();
      }
    }

    NODES.forEach(([s, x, y], i) => {
      const l = lit(i, t), w = widths[i], h = 64;
      const me = i === 0;
      if (me) {
        const pulse = .12 + .06 * Math.sin(t * 2.4);
        rr(ctx, x - w / 2 - 8, y - h / 2 - 8, w + 16, h + 16, 2);
        ctx.fillStyle = `rgba(${P},${pulse})`; ctx.fill();
      }
      rr(ctx, x - w / 2, y - h / 2, w, h, 0);
      ctx.fillStyle = me ? '#120c1f' : '#0a0a0a'; ctx.fill();
      ctx.lineWidth = me ? 2.5 : 1.5;
      ctx.strokeStyle = me ? `rgb(${P})` : l > 0 ? `rgba(70,70,70,${.5 + .5 * l})` : '#222';
      ctx.stroke();
      // A brief flash as a node is first understood.
      if (!me && l > 0 && l < 1) {
        ctx.strokeStyle = `rgba(${P},${1 - l})`; ctx.lineWidth = 2.5; ctx.stroke();
      }
      ctx.font = `22px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const c = Math.round(74 + (225 - 74) * l);
      ctx.fillStyle = me ? '#fff' : `rgb(${c},${c},${c})`;
      ctx.fillText(s, x, y + 1);
    });

    ctx.textBaseline = 'alphabetic';
    ctx.font = `20px ${MONO}`; ctx.fillStyle = `rgba(${P},.95)`; ctx.textAlign = 'center';
    ctx.fillText('// what I know', CX + 20, NODES[0][2] + 70);
    ctx.textAlign = 'left';

  }

  return { loop: LOOP, still: 5, draw };
};

export default bigpicture;
