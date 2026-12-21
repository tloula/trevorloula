/**
 * "How I Code with Agents": three flows sized to the change (big feature, medium
 * change, small bugs). Each one waits on me once for a plan, builds, goes
 * through trevor-code-review until it has no findings, and ends in a draft PR
 * I skim before it's ready for the team.
 */
import {
  AMBER, GRAY, GREEN, MONO, P, PURPLE, SANS, TEXT,
  check, clear, ease, lerp, loopAlpha, rr, seg, spinner,
  type HeroFactory,
} from './kit';

const LOOP = 14;
const CHIP_W = 262, CHIP_H = 112, CHIP_X = [320, 612, 904];
const REV = { x: 1250, y: 120, w: 360, h: 670 };
const PR = { x: 1680, w: 200 };
const ROW_Y = [290, 505, 720]; // row centers

interface Lane {
  name: string; sub: string; start: number;
  chips: { title: string; you?: boolean }[];
  /** Seconds spent at chip 1, chip 2, chip 3. */
  stay: [number, number, number];
  findings: number[]; pr: string; swarm?: number;
}

const LANES: Lane[] = [
  {
    name: 'BIG FEATURE', sub: '10k+ lines', start: .3,
    chips: [{ title: 'Design doc' }, { title: 'Sign-off', you: true }, { title: 'Build phase' }],
    stay: [2.2, 1.0, 1.0], findings: [6, 2, 0], pr: 'PR 1 of 4',
  },
  {
    name: 'MEDIUM', sub: 'one PR', start: 1.1,
    chips: [{ title: 'Prompt' }, { title: 'Plan', you: true }, { title: 'Build' }],
    stay: [.8, 1.1, 1.2], findings: [4, 1, 0], pr: 'Draft PR',
  },
  {
    name: 'SMALL BUGS', sub: 'swarms', start: 1.9,
    chips: [{ title: 'Telemetry' }, { title: 'Fix table', you: true }, { title: 'Swarm' }],
    stay: [.8, 1.1, 1.2], findings: [3, 0], pr: '5 draft PRs', swarm: 5,
  },
];

const MOVE = .35, ROUND = .8, PR_STAY = 1.5;

/** Local timeline for one lane: when it reaches each stop. */
function timeline(l: Lane) {
  const at: number[] = [0];
  for (let i = 0; i < 3; i++) at.push(at[at.length - 1] + l.stay[i] + MOVE);
  const revIn = at[3];
  const revOut = revIn + l.findings.length * ROUND;
  const prIn = revOut + MOVE;
  return { at, revIn, revOut, prIn, prDone: prIn + PR_STAY };
}

const threeFlows: HeroFactory = (ctx) => {
  const youPill = (x: number, y: number, color: string) => {
    ctx.font = `600 18px ${MONO}`;
    rr(ctx, x, y, 58, 30, 15);
    ctx.fillStyle = color === AMBER ? 'rgba(210,153,34,.15)' : color === GREEN ? 'rgba(63,185,80,.15)' : 'rgba(255,255,255,.05)';
    ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = color; ctx.stroke();
    ctx.fillStyle = color; ctx.textAlign = 'center';
    ctx.fillText('YOU', x + 29, y + 21);
  };

  function chip(x: number, cy: number, title: string, state: 'idle' | 'active' | 'wait' | 'done', t: number, sub?: string, you?: boolean) {
    const y = cy - CHIP_H / 2;
    rr(ctx, x, y, CHIP_W, CHIP_H, 14);
    ctx.fillStyle = '#0b0b0e'; ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = state === 'active' ? PURPLE : state === 'wait' ? AMBER : '#2a2a30';
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `600 30px ${SANS}`;
    ctx.fillStyle = state === 'idle' ? GRAY : TEXT;
    ctx.fillText(title, x + 24, y + (sub ? 50 : 66));
    if (sub) {
      ctx.font = `22px ${MONO}`;
      ctx.fillStyle = state === 'done' ? GREEN : GRAY;
      ctx.fillText(sub, x + 24, y + 86);
    }
    if (state === 'active') spinner(ctx, x + CHIP_W - 34, y + 36, 11, t, PURPLE, 3.5);
    if (state === 'done' && !you) check(ctx, x + CHIP_W - 34, y + 36, 20, GREEN, 3.5);
    if (you) youPill(x + CHIP_W - 74, y + 18, state === 'wait' ? AMBER : state === 'done' ? GREEN : '#3a3a40');
  }

  function dot(x: number, y: number, color = PURPLE, r = 10) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
  }

  function draw(t: number) {
    clear(ctx);
    ctx.globalAlpha = loopAlpha(t, LOOP);
    const base = ctx.globalAlpha;

    // Review column.
    const reviewing = LANES.some((l) => { const tl = timeline(l), lt = t - l.start; return lt >= tl.revIn && lt < tl.revOut; });
    rr(ctx, REV.x, REV.y, REV.w, REV.h, 20);
    ctx.fillStyle = '#0b0b0e'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = reviewing ? PURPLE : `rgba(${P},.45)`; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `600 26px ${MONO}`; ctx.fillStyle = PURPLE;
    ctx.fillText('trevor-code-review', REV.x + REV.w / 2, REV.y + 56);
    ctx.font = `20px ${MONO}`; ctx.fillStyle = GRAY;
    ctx.fillText('until 0 findings', REV.x + REV.w / 2, REV.y + 88);

    // Column headers.
    ctx.font = `20px ${MONO}`; ctx.fillStyle = GRAY; ctx.textAlign = 'left';
    ctx.fillText('FLOW', 70, 150);
    ctx.fillText('PR', PR.x, 150);

    LANES.forEach((l, i) => {
      const cy = ROW_Y[i];
      const tl = timeline(l);
      const lt = t - l.start;

      // Lane label.
      ctx.textAlign = 'left';
      ctx.font = `600 24px ${MONO}`; ctx.fillStyle = TEXT;
      ctx.fillText(l.name, 70, cy - 4);
      ctx.font = `22px ${MONO}`; ctx.fillStyle = GRAY;
      ctx.fillText(l.sub, 70, cy + 30);

      // Connectors.
      const stops = [CHIP_X[0] + CHIP_W, CHIP_X[1], CHIP_X[1] + CHIP_W, CHIP_X[2], CHIP_X[2] + CHIP_W, REV.x, REV.x + REV.w, PR.x];
      for (let k = 0; k < stops.length; k += 2) {
        ctx.beginPath(); ctx.moveTo(stops[k], cy); ctx.lineTo(stops[k + 1], cy);
        ctx.strokeStyle = '#2a2a30'; ctx.lineWidth = 2; ctx.stroke();
      }

      // Chips.
      l.chips.forEach((c, k) => {
        const arrive = tl.at[k], leave = arrive + l.stay[k];
        let state: 'idle' | 'active' | 'wait' | 'done' = 'idle';
        if (lt >= leave) state = 'done';
        else if (lt >= arrive) state = c.you ? 'wait' : 'active';
        let sub: string | undefined;
        if (i === 0 && k === 0 && state !== 'idle') {
          // The agent design doc gets its own review loop before sign-off.
          const r = Math.min(3, 1 + Math.floor((lt - arrive) / (l.stay[0] / 3)));
          sub = state === 'done' ? 'reviewed' : `review round ${r}`;
        }
        if (c.you && state === 'wait') sub = lt > leave - .4 ? 'approved' : 'needs you';
        if (c.you && state === 'done') sub = 'approved';
        if (l.swarm && k === 2 && state !== 'idle') sub = `${l.swarm} sessions`;
        chip(CHIP_X[k], cy, c.title, state, t, sub, c.you);
      });

      // Moving packet between stops.
      for (let k = 0; k < 4; k++) {
        const from = k === 0 ? null : stops[2 * k - 2];
        if (from === null) continue;
        const go = (k < 3 ? tl.at[k] : tl.revIn) - MOVE;
        const p = seg(lt, go, MOVE);
        if (p > 0 && p < 1) {
          const x = lerp(stops[2 * k - 2], stops[2 * k - 1], ease(p));
          if (l.swarm && k === 3) for (let s = 0; s < l.swarm; s++) dot(x - s * 18, cy + (s - 2) * 14, PURPLE, 6);
          else dot(x, cy);
        }
      }
      const outP = seg(lt, tl.revOut, MOVE);
      if (outP > 0 && outP < 1) {
        const x = lerp(stops[6], stops[7], ease(outP));
        if (l.swarm) for (let s = 0; s < l.swarm; s++) dot(x - s * 18, cy + (s - 2) * 14, GREEN, 6);
        else dot(x, cy, GREEN);
      }

      // Review row inside the column.
      if (lt >= tl.revIn) {
        const inRev = lt < tl.revOut;
        const round = Math.min(l.findings.length - 1, Math.floor((lt - tl.revIn) / ROUND));
        const n = inRev ? l.findings[round] : 0;
        const cx = REV.x + 44;
        if (inRev) spinner(ctx, cx, cy - 8, 13, t, PURPLE, 4);
        else check(ctx, cx, cy - 8, 24, GREEN, 4);
        ctx.textAlign = 'left';
        ctx.font = `600 28px ${SANS}`; ctx.fillStyle = n ? TEXT : GREEN;
        ctx.fillText(`${n} finding${n === 1 ? '' : 's'}`, cx + 34, cy + 2);
        ctx.font = `20px ${MONO}`; ctx.fillStyle = GRAY;
        ctx.fillText(inRev ? `round ${round + 1}` : `clean after ${l.findings.length}`, cx + 34, cy + 32);
      }

      // PR card.
      if (lt >= tl.prIn) {
        const ap = ease(seg(lt, tl.prIn, .3));
        const ready = lt >= tl.prDone;
        const y = cy - CHIP_H / 2;
        ctx.globalAlpha = base * ap;
        rr(ctx, PR.x, y, PR.w, CHIP_H, 14);
        ctx.fillStyle = '#0b0b0e'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = ready ? GREEN : AMBER; ctx.stroke();
        ctx.textAlign = 'left';
        ctx.font = `600 26px ${SANS}`; ctx.fillStyle = TEXT;
        ctx.fillText(l.pr, PR.x + 20, y + 48);
        ctx.font = `20px ${MONO}`; ctx.fillStyle = ready ? GREEN : AMBER;
        ctx.fillText(ready ? 'ready' : 'you skim', PR.x + 20, y + 86);
        if (ready) check(ctx, PR.x + PR.w - 32, y + 80, 20, GREEN, 3.5);
        ctx.globalAlpha = base;
      }
    });
    ctx.textAlign = 'left';
    ctx.globalAlpha = base;
  }

  return { loop: LOOP, still: 12.4, draw };
};

export default threeFlows;
