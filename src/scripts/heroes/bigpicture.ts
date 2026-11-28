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
const CX = 960, CY = 430;
const ME = 'Control plane API';

// [label, x, y], hand placed so everything stays above the post title box.
const NODES: [string, number, number][] = [
  [ME, CX, CY],
  ['Frontend', 700, 300], ['CLI', 1220, 290], ['Build service', 690, 560], ['Auth / SSO', 1230, 570],
  ['Deploy pipeline', 960, 640], ['Database', 960, 215],
  ['Sandbox', 420, 420], ['Container registry', 430, 690], ['Git integration', 470, 150],
  ['Secrets', 1500, 430], ['Data plane', 1490, 700], ['Billing', 1450, 150],
  ['Load balancer', 760, 785], ['Autoscaler', 1180, 790],
  ['Edge proxy', 160, 250], ['Custom domains', 175, 560], ['TLS certs', 150, 790],
  ['Metrics', 1760, 250], ['Logs', 1770, 560], ['Health checks', 1740, 800],
  ['Quotas', 1690, 95], ['Usage metering', 230, 90], ['Storage', 960, 70],
];

const dist = (a: number[], b: number[]) => Math.hypot(a[1] - b[1], (a[2] - b[2]) * 1.6);

const bigpicture: HeroFactory = (ctx) => {
  // Connect each node to its two nearest neighbors, once.
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  NODES.forEach((n, i) => {
    NODES.map((m, j) => [j, dist(n, m)] as const)
      .filter(([j]) => j !== i)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 2)
      .forEach(([j]) => {
        const k = i < j ? `${i}-${j}` : `${j}-${i}`;
        if (!seen.has(k)) { seen.add(k); edges.push([i, j]); }
      });
  });
  // How far each node is from you, scaled so the farthest is 1.
  const far = Math.max(...NODES.map((n) => dist(n, NODES[0])));
  const reach = NODES.map((n) => dist(n, NODES[0]) / far);

  ctx.font = `22px ${SANS}`;
  const widths = NODES.map(([s]) => ctx.measureText(s).width + 44);

  /** How lit a node is at time t, 0..1. The lit area grows outward over the loop. */
  const radius = (t: number) => .05 + 1.0 * seg(t, .8, 10.5);
  const lit = (i: number, t: number) => i === 0 ? 1 : seg(radius(t) - reach[i], 0, .08);

  function draw(t: number) {
    clear(ctx);
    const base = loopAlpha(t, LOOP, .4, 1);
    ctx.globalAlpha = base;
    const r = radius(t);

    // Soft glow around what's known.
    const gr = 200 + r * 1100;
    const g = ctx.createRadialGradient(CX, CY, 0, CX, CY, gr);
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
    ctx.fillText('// what I know', CX, CY - 56);
    ctx.textAlign = 'left';

  }

  return { loop: LOOP, still: 7, draw };
};

export default bigpicture;
