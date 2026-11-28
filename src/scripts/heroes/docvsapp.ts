/**
 * "Design Docs in the AI Era": a 28-page AI design doc scrolls by faster and faster,
 * slop phrases lighting up, while three clicks through the design app explain it.
 */
import {
  DIM, GRAY, GREEN, MONO, RED, SANS, TEXT,
  clear, ease, hud, loopAlpha, pointer, ripple, rr, seg,
  type Ctx, type HeroFactory,
} from './kit';

const LOOP = 15;
const DOC = { x: 150, y: 200, w: 760, h: 640 };
const APP = { x: 1010, y: 200, w: 760, h: 640 };
const PAGE_H = 940, PAGE_GAP = 26, PAGES = 28;
const SERIF = 'Georgia, "Times New Roman", serif';
const BODY = `22px ${SERIF}`, LINE = 34, PAD = 60;

const HEADINGS = [
  'Schedule Persistence Considerations', 'Retry Semantics and Edge Cases', 'Risk Assessment Matrix',
  'Alternative Approaches Considered', 'Data Integrity Guarantees', 'Open Questions (Continued)',
];
// [text, slop]
const SENTENCES: [string, boolean][] = [
  ['It is important to note that the scheduling subsystem introduces a number of nuanced considerations.', false],
  ['This approach remains untested', true],
  ['under sustained production load, and', false],
  ['the behavior of the retry path remains unverified.', true],
  ['Additionally,', false],
  ['a successful migration does not mean that data integrity is guaranteed.', true],
  ['The following sections provide a comprehensive overview of the key trade-offs, risks, and mitigations, as outlined in Appendix F.', false],
  ['It is worth noting that', false],
  ['this has not been validated end to end.', true],
  ['As discussed in Section 2.1.4, the proposed design builds upon the existing architecture while introducing a robust and scalable foundation for future enhancements.', false],
  ['Passing tests does not mean that the feature is correct.', true],
  ['Further analysis may be warranted.', false],
];

type Word = { s: string; x: number; line: number; slop: boolean };
type Run = { line: number; x0: number; x1: number };
type Page = { heading: string; words: Word[]; runs: Run[] };

const SECTIONS: [string, number][] = [['Data model', 2.0], ['API', 6.0], ['Request flow', 10.0]];
const NAV = { x: APP.x + 24, y: APP.y + 100, w: 170, h: 52 };
const navY = (i: number) => NAV.y + i * (NAV.h + 10);
const CLICK = 0.55; // pointer travel time before each click

/** Builder's logo: the gradient arrow and its speed streaks, in an 18x18 box. */
const ARROW = 'M17.62 8.22L7.62 0.22C7.45 0.08 7.24 0 7 0C6.45 0 6 0.45 6 1C6 1.19 6.05 1.36 6.14 1.51L10.58 9L6.14 16.49C6.05 16.64 6 16.81 6 17C6 17.55 6.45 18 7 18C7.24 18 7.45 17.92 7.62 17.78L12.14 14.17L13.16 13.35L17.62 9.78C17.85 9.6 18 9.32 18 9C18 8.68 17.85 8.4 17.62 8.22Z';
function logo(ctx: Ctx, x: number, y: number, s: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 18, s / 18);
  const g = ctx.createLinearGradient(6, 0, 18, 13);
  g.addColorStop(0, '#3BD5FF'); g.addColorStop(.5, '#367AF2'); g.addColorStop(1, '#9C6CFE');
  ctx.fillStyle = g;
  ctx.fill(new Path2D(ARROW));
  ctx.strokeStyle = '#7A41DC';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const [a, b, yy] of [[1, 2, 9], [5, 7.6, 9], [1, 5.2, 13], [1, 3.6, 17]]) { ctx.moveTo(a, yy); ctx.lineTo(b, yy); }
  ctx.stroke();
  ctx.restore();
}

const docvsapp: HeroFactory = (ctx) => {
  // Lay out each page's words once.
  ctx.font = BODY;
  const space = ctx.measureText(' ').width;
  const maxW = DOC.w - PAD * 2;
  const pages: Page[] = Array.from({ length: PAGES }, (_, p) => {
    const words: Word[] = [];
    let x = 0, line = 0;
    for (let k = 0; k < 24; k++) {
      const [text, slop] = SENTENCES[(p * 5 + k) % SENTENCES.length];
      for (const s of text.split(' ')) {
        const w = ctx.measureText(s).width;
        if (x > 0 && x + w > maxW) { x = 0; line++; }
        words.push({ s, x, line, slop });
        x += w + space;
      }
      if (k % 6 === 5) { x = 0; line += 2; }
    }
    // Merge neighboring slop words on a line into one highlight.
    const runs: Run[] = [];
    words.forEach((w, i) => {
      if (!w.slop) return;
      const end = w.x + ctx.measureText(w.s).width;
      const prev = runs[runs.length - 1];
      if (prev && prev.line === w.line && words[i - 1]?.slop) prev.x1 = end;
      else runs.push({ line: w.line, x0: w.x, x1: end });
    });
    return { heading: `4.${(p % 6) + 1}.${(p % 4) + 2} ${HEADINGS[p % HEADINGS.length]}`, words, runs };
  });
  const TOTAL = PAGES * (PAGE_H + PAGE_GAP) - DOC.h;
  // Scrolling starts slow and speeds up until it hits the last page.
  const scrollAt = (t: number) => TOTAL * Math.pow(seg(t, .6, 11.2), 2.6);

  function drawDoc(t: number, base: number) {
    rr(ctx, DOC.x, DOC.y, DOC.w, DOC.h, 8);
    ctx.fillStyle = '#26262a'; ctx.fill();
    ctx.save();
    rr(ctx, DOC.x, DOC.y, DOC.w, DOC.h, 8); ctx.clip();
    const scroll = scrollAt(t);
    const first = Math.floor(scroll / (PAGE_H + PAGE_GAP));
    for (let p = first; p < Math.min(PAGES, first + 2); p++) {
      const top = DOC.y + p * (PAGE_H + PAGE_GAP) - scroll;
      ctx.fillStyle = '#f4f4f2';
      ctx.fillRect(DOC.x, top, DOC.w, PAGE_H);
      ctx.font = `600 30px ${SANS}`; ctx.fillStyle = '#1d1d1f';
      ctx.fillText(pages[p].heading, DOC.x + PAD, top + 84, DOC.w - PAD * 2);
      ctx.font = `18px ${SANS}`; ctx.fillStyle = '#8a8a8a';
      ctx.fillText('Recurring Check-ins Design · v7 (final) (2)', DOC.x + PAD, top + 118);
      const y0 = top + 172;
      for (const r of pages[p].runs) {
        const y = y0 + r.line * LINE;
        if (y > top + PAGE_H - 40) continue;
        // Slop lights up once it's scrolled into the top part of the view.
        const lit = ease((DOC.y + DOC.h * .75 - y) / 120);
        if (lit <= 0) continue;
        const x = Math.round(DOC.x + PAD + r.x0 - 4), w = Math.round(r.x1 - r.x0 + 8);
        ctx.globalAlpha = base * lit;
        ctx.fillStyle = '#ffd9d9'; ctx.fillRect(x, y - 23, w, 31);
        ctx.fillStyle = RED; ctx.fillRect(x, y + 6, w, 2.5);
        ctx.globalAlpha = base;
      }
      ctx.font = BODY;
      for (const w of pages[p].words) {
        const y = y0 + w.line * LINE;
        if (y < DOC.y - 40 || y > DOC.y + DOC.h + 40 || y > top + PAGE_H - 40) continue;
        ctx.fillStyle = '#2a2a2a';
        ctx.fillText(w.s, DOC.x + PAD + w.x, y);
      }
    }
    // Page counter pinned to the bottom of the view.
    const page = Math.min(PAGES, Math.floor((scroll + DOC.h * .5) / (PAGE_H + PAGE_GAP)) + 1);
    const label = `Page ${page} of ${PAGES}`;
    ctx.font = `18px ${MONO}`;
    const lw = ctx.measureText(label).width + 28;
    rr(ctx, DOC.x + DOC.w - lw - 18, DOC.y + DOC.h - 52, lw, 36, 8);
    ctx.fillStyle = 'rgba(30,30,32,.88)'; ctx.fill();
    ctx.fillStyle = '#e6e6e6'; ctx.fillText(label, DOC.x + DOC.w - lw - 4, DOC.y + DOC.h - 28);
    // Scrollbar.
    const th = Math.max(40, DOC.h * DOC.h / (TOTAL + DOC.h));
    rr(ctx, DOC.x + DOC.w - 10, DOC.y + 6 + (DOC.h - 12 - th) * (scroll / TOTAL), 5, th, 3);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
    ctx.restore();
  }

  function entity(x: number, y: number, w: number, name: string, rows: [string, string, string?][], a: number, isNew = false) {
    if (a <= 0) return;
    const base = ctx.globalAlpha;
    ctx.globalAlpha = base * a;
    const h = 52 + rows.length * 38 + 8;
    const yy = y + (1 - a) * 16;
    rr(ctx, x, yy, w, h, 10);
    ctx.fillStyle = isNew ? '#0f1a12' : '#141416'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = isNew ? GREEN : '#333338'; ctx.stroke();
    ctx.font = `600 22px ${SANS}`; ctx.fillStyle = TEXT; ctx.fillText(name, x + 16, yy + 34);
    if (isNew) {
      const nw = ctx.measureText(name).width;
      rr(ctx, x + 26 + nw, yy + 14, 50, 24, 5); ctx.fillStyle = '#1f6f2f'; ctx.fill();
      ctx.font = `700 14px ${MONO}`; ctx.fillStyle = '#c6f6cf'; ctx.fillText('NEW', x + 37 + nw, yy + 31);
    }
    ctx.beginPath(); ctx.moveTo(x, yy + 50); ctx.lineTo(x + w, yy + 50); ctx.strokeStyle = '#2a2a2e'; ctx.lineWidth = 1.5; ctx.stroke();
    rows.forEach(([f, ty, hl], i) => {
      const ry = yy + 52 + i * 38;
      if (hl) { ctx.fillStyle = '#3a2e10'; ctx.fillRect(x + 2, ry + 2, w - 4, 36); }
      ctx.font = `18px ${MONO}`;
      ctx.fillStyle = TEXT; ctx.fillText(f, x + 16, ry + 27);
      ctx.fillStyle = GRAY; ctx.textAlign = 'right'; ctx.fillText(ty, x + w - 16, ry + 27); ctx.textAlign = 'left';
    });
    ctx.globalAlpha = base;
  }

  function line(x1: number, y1: number, x2: number, y2: number, p: number) {
    if (p <= 0) return;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p);
    ctx.strokeStyle = '#4a4a50'; ctx.lineWidth = 2; ctx.stroke();
  }

  function drawApp(t: number, base: number) {
    rr(ctx, APP.x, APP.y, APP.w, APP.h, 18);
    ctx.fillStyle = '#111113'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#262629'; ctx.stroke();
    logo(ctx, APP.x + 24, APP.y + 18, 26);
    ctx.font = `22px ${SANS}`; ctx.fillStyle = TEXT;
    ctx.fillText('Recurring check-ins · Design', APP.x + 64, APP.y + 39);
    ctx.font = `16px ${MONO}`; ctx.fillStyle = GREEN; ctx.textAlign = 'right';
    ctx.fillText('● SSO · your team only', APP.x + APP.w - 22, APP.y + 38); ctx.textAlign = 'left';
    ctx.beginPath(); ctx.moveTo(APP.x, APP.y + 60); ctx.lineTo(APP.x + APP.w, APP.y + 60);
    ctx.moveTo(NAV.x + NAV.w + 20, APP.y + 60); ctx.lineTo(NAV.x + NAV.w + 20, APP.y + APP.h);
    ctx.strokeStyle = '#262629'; ctx.lineWidth = 2; ctx.stroke();

    const active = SECTIONS.reduce((a, [, at], i) => (t >= at ? i : a), -1);
    SECTIONS.forEach(([name], i) => {
      if (i === active) { rr(ctx, NAV.x, navY(i), NAV.w, NAV.h, 8); ctx.fillStyle = '#231a3d'; ctx.fill(); }
      ctx.font = `21px ${SANS}`; ctx.fillStyle = i === active ? TEXT : GRAY;
      ctx.fillText(name, NAV.x + 14, navY(i) + 34);
    });

    const cx = NAV.x + NAV.w + 44, cy = APP.y + 92;
    if (active < 0) {
      ctx.font = `20px ${SANS}`; ctx.fillStyle = DIM;
      ctx.fillText('Pick a section', cx, cy + 30);
      return;
    }
    const at = SECTIONS[active][1];
    const a = (d: number) => ease(seg(t, at + d, .45));
    ctx.save();
    ctx.globalAlpha = base * ease(seg(t, at, .25));
    ctx.font = `600 30px ${SANS}`; ctx.fillStyle = TEXT;
    ctx.fillText(SECTIONS[active][0], cx, cy + 30);
    if (active === 0) {
      ctx.font = `18px ${SANS}`; ctx.fillStyle = GRAY; ctx.fillText('What changed in PR #87', cx, cy + 60);
      line(cx + 220, cy + 140, cx + 260, cy + 140, a(.5));
      line(cx + 375, cy + 216, cx + 375, cy + 290, a(.9));
      entity(cx, cy + 92, 220, 'User', [['id', 'uuid'], ['timezone', 'text']], a(.1));
      entity(cx + 260, cy + 92, 230, 'CheckIn', [['id', 'uuid'], ['scheduleId', 'uuid?', 'hl']], a(.4));
      entity(cx + 260, cy + 290, 230, 'Schedule', [['rrule', 'text'], ['nextRunAt', 'tstz']], a(.8), true);
      ctx.font = `17px ${MONO}`;
      ctx.globalAlpha = base * a(1.4);
      ctx.fillStyle = GREEN; ctx.fillText('■ new', cx, cy + 330);
      ctx.fillStyle = '#d29922'; ctx.fillText('■ changed', cx, cy + 360);
    } else if (active === 1) {
      const eps: [string, string, string][] = [
        ['PUT', '/checkins/{id}/schedule', 'Create or replace a schedule'],
        ['GET', '/checkins/{id}/schedule', 'Next run and rule'],
        ['DEL', '/checkins/{id}/schedule', 'Stop repeating'],
      ];
      eps.forEach(([m, path, note], i) => {
        const p = a(.1 + i * .25);
        if (p <= 0) return;
        ctx.globalAlpha = base * p;
        const y = cy + 70 + i * 120 + (1 - p) * 14;
        rr(ctx, cx, y, 490, 100, 10); ctx.fillStyle = '#141416'; ctx.fill();
        ctx.strokeStyle = '#333338'; ctx.lineWidth = 2; ctx.stroke();
        rr(ctx, cx + 16, y + 18, 62, 30, 6); ctx.fillStyle = m === 'PUT' ? '#1f3f73' : m === 'GET' ? '#1d4d2a' : '#5a1f22'; ctx.fill();
        ctx.font = `700 16px ${MONO}`; ctx.fillStyle = TEXT; ctx.textAlign = 'center'; ctx.fillText(m, cx + 47, y + 39); ctx.textAlign = 'left';
        ctx.font = `19px ${MONO}`; ctx.fillText(path, cx + 94, y + 40);
        ctx.font = `18px ${SANS}`; ctx.fillStyle = GRAY; ctx.fillText(note, cx + 16, y + 80);
      });
    } else {
      const steps = ['PUT /schedule', 'validate rrule', 'Schedule row', 'job queue', 'send check-in'];
      steps.forEach((s, i) => {
        const p = a(.1 + i * .2);
        if (p <= 0) return;
        ctx.globalAlpha = base * p;
        const y = cy + 66 + i * 86;
        rr(ctx, cx + 60, y, 370, 58, 10); ctx.fillStyle = i === 2 ? '#0f1a12' : '#141416'; ctx.fill();
        ctx.strokeStyle = i === 2 ? GREEN : '#333338'; ctx.lineWidth = 2; ctx.stroke();
        ctx.font = `19px ${MONO}`; ctx.fillStyle = TEXT; ctx.textAlign = 'center'; ctx.fillText(s, cx + 245, y + 36); ctx.textAlign = 'left';
        if (i > 0) line(cx + 245, y - 28, cx + 245, y, p);
      });
      // A request dot travels down the flow.
      const u = seg(t, at + 1.2, 2.2);
      if (u > 0 && u < 1) {
        ctx.globalAlpha = base;
        const y = cy + 66 + 29 + u * 4 * 86;
        ctx.beginPath(); ctx.arc(cx + 60, y, 8, 0, Math.PI * 2); ctx.fillStyle = 'rgb(140,92,245)'; ctx.fill();
      }
    }
    ctx.restore();
  }

  function pointerAt(t: number): [number, number] {
    let x = APP.x + APP.w - 120, y = APP.y + APP.h - 80;
    for (const [i, [, at]] of SECTIONS.entries()) {
      const tx = NAV.x + 90 + i * 6, ty = navY(i) + 30;
      const p = ease(seg(t, at - CLICK, CLICK - .05));
      x += (tx - x) * p; y += (ty - y) * p;
    }
    return [x, y];
  }

  function draw(t: number) {
    clear(ctx);
    ctx.globalAlpha = loopAlpha(t, LOOP);
    const base = ctx.globalAlpha;
    const clicks = SECTIONS.filter(([, at]) => t >= at).length;
    hud(ctx, 'PAGES', String(PAGES), DOC.x, 74);
    hud(ctx, 'ACTUALLY READ', '0', 960, 74, RED, 'center');
    hud(ctx, 'CLICKS TO GET IT', String(clicks), APP.x + APP.w, 74, clicks === 3 ? GREEN : TEXT, 'right');

    drawDoc(t, base);
    ctx.font = `28px ${MONO}`; ctx.fillStyle = DIM; ctx.textAlign = 'center';
    ctx.fillText('vs', 960, DOC.y + DOC.h / 2 + 8); ctx.textAlign = 'left';
    drawApp(t, base);

    const [px, py] = pointerAt(t);
    for (const [, at] of SECTIONS) ripple(ctx, px, py, seg(t, at, .5));
    ctx.globalAlpha = base;
    pointer(ctx, px, py);
  }

  return { loop: LOOP, still: 12.5, draw };
};

export default docvsapp;
