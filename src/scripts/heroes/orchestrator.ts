/**
 * "I Moved My Agents to the Cloud": one orchestrator sends work to four threads,
 * one thread asks it a question, it answers with what another thread learned,
 * and every thread ends with a PR.
 */
import {
  AMBER, GRAY, GREEN, MONO, P, PURPLE, SANS, TEXT, W,
  check, clear, ease, loopAlpha, rr, seg, spinner,
  type HeroFactory,
} from './kit';

const LOOP = 13;
const ORCH = { x: 510, y: 200, w: 900, h: 200 };
const CARD_W = 390, CARD_H = 210, CARD_Y = 540, GAP = 30;
const X0 = (W - (CARD_W * 4 + GAP * 3)) / 2;

const THREADS = [
  { title: 'Token refresh', start: .6, done: 7.4 },
  { title: 'Email digest', start: .9, done: 8.2 },
  { title: 'Session bug', start: 1.2, done: 9.8 },
  { title: 'Admin charts', start: 1.5, done: 9.0 },
];
const Q = 2; // the thread that asks a question
const ASK = 3.6, ASK_ARRIVE = 4.4, ANSWER = 5.4, ANSWER_ARRIVE = 6.2;

/** What the orchestrator is doing, one line at a time. */
const STATUS: { at: number; text: string; color: string }[] = [
  { at: 0, text: 'Sending work to 4 threads', color: TEXT },
  { at: ASK_ARRIVE, text: 'Session bug: "Where are sessions stored?"', color: AMBER },
  { at: ANSWER, text: '"Token refresh moved them to Redis."', color: PURPLE },
  { at: 10.2, text: '4 PRs ready for review', color: GREEN },
];

const orchestrator: HeroFactory = (ctx) => {
  const cardX = (i: number) => X0 + i * (CARD_W + GAP);
  const from = { x: ORCH.x + ORCH.w / 2, y: ORCH.y + ORCH.h };
  const midY = (from.y + CARD_Y) / 2;

  /** Point along the elbow wire from the orchestrator down to thread i, p in 0..1. */
  function wirePoint(i: number, p: number) {
    const to = { x: cardX(i) + CARD_W / 2, y: CARD_Y };
    const a = midY - from.y, b = Math.abs(to.x - from.x), c = to.y - midY;
    let d = p * (a + b + c);
    if (d <= a) return { x: from.x, y: from.y + d };
    d -= a;
    if (d <= b) return { x: from.x + Math.sign(to.x - from.x) * d, y: midY };
    return { x: to.x, y: midY + d - b };
  }

  function wire(i: number, p: number, color: string) {
    ctx.beginPath(); ctx.moveTo(from.x, from.y);
    for (let k = 1; k <= 60 * p; k++) { const q = wirePoint(i, k / 60); ctx.lineTo(q.x, q.y); }
    const e = wirePoint(i, p); ctx.lineTo(e.x, e.y);
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.lineJoin = 'miter'; ctx.stroke();
  }

  function dot(i: number, p: number, color: string) {
    const q = wirePoint(i, p);
    ctx.beginPath(); ctx.arc(q.x, q.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
  }

  function draw(t: number) {
    clear(ctx);
    ctx.globalAlpha = loopAlpha(t, LOOP);
    const base = ctx.globalAlpha;

    THREADS.forEach((th, i) => {
      const p = seg(t, th.start - .4, .6);
      if (p > 0) wire(i, ease(p), t >= th.done ? 'rgba(63,185,80,.5)' : `rgba(${P},.5)`);
      if (p > 0 && p < 1) dot(i, p, PURPLE);
    });
    const up = seg(t, ASK, ASK_ARRIVE - ASK);
    if (up > 0 && up < 1) dot(Q, 1 - ease(up), AMBER);
    const down = seg(t, ANSWER, ANSWER_ARRIVE - ANSWER);
    if (down > 0 && down < 1) dot(Q, ease(down), PURPLE);

    // Orchestrator.
    rr(ctx, ORCH.x, ORCH.y, ORCH.w, ORCH.h, 20);
    ctx.fillStyle = '#0b0b0e'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = PURPLE; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `24px ${MONO}`; ctx.fillStyle = PURPLE;
    ctx.fillText('ORCHESTRATOR', W / 2, ORCH.y + 62);
    let cur = STATUS[0];
    for (const s of STATUS) if (t >= s.at) cur = s;
    const a = ease(seg(t, cur.at, .4));
    ctx.globalAlpha = base * a;
    ctx.font = `500 40px ${SANS}`; ctx.fillStyle = cur.color;
    ctx.fillText(cur.text, W / 2, ORCH.y + 135 + (1 - a) * 10);
    ctx.globalAlpha = base;

    // Threads.
    THREADS.forEach((th, i) => {
      const ap = ease(seg(t, th.start, .5));
      if (ap <= 0) return;
      ctx.globalAlpha = base * ap;
      const x = cardX(i), y = CARD_Y + (1 - ap) * 24, cx = x + CARD_W / 2;
      const asking = i === Q && t >= ASK && t < ANSWER_ARRIVE;
      const done = t >= th.done;
      rr(ctx, x, y, CARD_W, CARD_H, 18);
      ctx.fillStyle = '#0b0b0e'; ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = done ? GREEN : asking ? AMBER : '#2a2a30';
      ctx.stroke();
      ctx.font = `20px ${MONO}`; ctx.fillStyle = GRAY;
      ctx.fillText('THREAD', cx, y + 52);
      ctx.font = `600 36px ${SANS}`; ctx.fillStyle = TEXT;
      ctx.fillText(th.title, cx, y + 104);

      ctx.font = `28px ${SANS}`;
      const label = done ? 'PR opened' : asking ? 'Has a question' : 'Working';
      const lw = ctx.measureText(label).width;
      const lx = cx - (lw + 40) / 2, ly = y + 166;
      if (done) check(ctx, lx + 12, ly - 10, 22, GREEN, 4);
      else if (asking) { ctx.beginPath(); ctx.arc(lx + 12, ly - 10, 10, 0, Math.PI * 2); ctx.fillStyle = AMBER; ctx.fill(); }
      else spinner(ctx, lx + 12, ly - 10, 12, t, PURPLE, 4);
      ctx.textAlign = 'left';
      ctx.fillStyle = done ? GREEN : asking ? AMBER : GRAY;
      ctx.fillText(label, lx + 40, ly);
      ctx.textAlign = 'center';
    });
    ctx.textAlign = 'left';
    ctx.globalAlpha = base;
  }

  return { loop: LOOP, still: 11, draw };
};

export default orchestrator;
