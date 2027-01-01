/**
 * "AI for Normal People": one AI app (the harness) does the same task while the
 * model underneath swaps between labs. The app, its tools and the task stay the
 * same; only the model in the picker changes.
 */
import {
  GRAY, GREEN, MONO, P, PURPLE, SANS, TEXT,
  check, clear, ease, icon, loopAlpha, rr, seg, spinner,
  type HeroFactory,
} from './kit';

const MODELS = [
  { key: 'openai', name: 'GPT-6' },
  { key: 'anthropic', name: 'Claude Opus' },
  { key: 'gemini', name: 'Gemini 4 Neon' },
  { key: 'spacex', name: 'Grok 5' },
];
const CYCLE = 5, LOOP = CYCLE * 3;
// Models shown in each cycle (indexes into MODELS).
const ORDER = [1, 0, 2];
const WIN = { x: 130, y: 70, w: 1120, h: 690 };
const PICK = { x: 1340, y: 200, w: 450 };
const STEPS = [
  { icon: 'cal', text: 'Read your calendar' },
  { icon: 'mail', text: "Found the dentist's email" },
  { icon: 'cal', text: 'Moved it to Tue 3:00 PM' },
  { icon: 'mail', text: 'Sent the email' },
];
const ASK = 'Move my dentist appointment to next week and let them know.';
const DONE = 'Done. Moved to Tuesday at 3pm and emailed the office.';

const modelHarness: HeroFactory = (ctx, assets) => {
  function draw(t: number) {
    clear(ctx);
    ctx.globalAlpha = loopAlpha(t, LOOP);
    const base = ctx.globalAlpha;
    const c = Math.floor(t / CYCLE);
    const lt = t - c * CYCLE;
    const m = MODELS[ORDER[c]];

    // App window.
    rr(ctx, WIN.x, WIN.y, WIN.w, WIN.h, 18);
    ctx.fillStyle = '#0b0b0e'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#2a2a30'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(WIN.x, WIN.y + 76); ctx.lineTo(WIN.x + WIN.w, WIN.y + 76);
    ctx.strokeStyle = '#1d1d22'; ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(WIN.x + 36 + i * 26, WIN.y + 38, 7, 0, Math.PI * 2); ctx.fillStyle = '#333'; ctx.fill(); }
    ctx.font = `22px ${MONO}`; ctx.fillStyle = GRAY; ctx.textAlign = 'left';
    ctx.fillText('HARNESS · your AI app', WIN.x + 130, WIN.y + 46);

    // User message bubble.
    const askA = ease(seg(lt, .2, .4));
    ctx.globalAlpha = base * askA;
    ctx.font = `30px ${SANS}`;
    const bw = 760, bx = WIN.x + WIN.w - 50 - bw, by = WIN.y + 110;
    rr(ctx, bx, by, bw, 96, 16); ctx.fillStyle = '#1a1a20'; ctx.fill();
    ctx.fillStyle = TEXT;
    ctx.fillText('Move my dentist appointment to next week', bx + 26, by + 40);
    ctx.fillText('and let them know.', bx + 26, by + 78);
    ctx.globalAlpha = base;

    // Tool steps.
    STEPS.forEach((s, i) => {
      const start = .9 + i * .55;
      if (lt < start) return;
      const y = WIN.y + 270 + i * 52;
      ctx.globalAlpha = base * ease(seg(lt, start, .25));
      icon(ctx, assets[s.icon], WIN.x + 50, y - 24, 30);
      ctx.font = `24px ${MONO}`; ctx.fillStyle = GRAY;
      ctx.fillText(s.text, WIN.x + 96, y);
      const w = ctx.measureText(s.text).width;
      if (lt < start + .45) spinner(ctx, WIN.x + 120 + w, y - 8, 9, t, PURPLE, 3);
      else check(ctx, WIN.x + 120 + w, y - 8, 18, GREEN, 3);
      ctx.globalAlpha = base;
    });

    // Answer, typed out.
    const typeP = seg(lt, 3.3, .9);
    if (typeP > 0) {
      ctx.font = `30px ${SANS}`; ctx.fillStyle = TEXT;
      ctx.fillText(DONE.slice(0, Math.round(DONE.length * typeP)), WIN.x + 50, WIN.y + 520);
    }

    // Input bar with the model pill.
    const iy = WIN.y + WIN.h - 120;
    rr(ctx, WIN.x + 40, iy, WIN.w - 80, 84, 16);
    ctx.lineWidth = 2; ctx.strokeStyle = '#2a2a30'; ctx.stroke();
    ctx.font = `26px ${SANS}`; ctx.fillStyle = '#5a5a5a';
    ctx.fillText('Ask anything…', WIN.x + 70, iy + 52);
    const swap = seg(lt, 0, .35);
    ctx.font = `24px ${MONO}`;
    const label = `Model: ${m.name}`;
    const pw = ctx.measureText(label).width + 90;
    const px = WIN.x + WIN.w - 60 - pw;
    rr(ctx, px, iy + 16, pw, 52, 10);
    ctx.fillStyle = `rgba(${P},${.25 * (1 - swap)})`; ctx.fill();
    ctx.strokeStyle = PURPLE; ctx.stroke();
    icon(ctx, assets[m.key], px + 14, iy + 28, 28);
    ctx.fillStyle = TEXT; ctx.fillText(label, px + 52, iy + 51);

    // Model picker.
    const ph = 80 + MODELS.length * 76;
    rr(ctx, PICK.x, PICK.y, PICK.w, ph, 18);
    ctx.fillStyle = '#0b0b0e'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = PURPLE; ctx.stroke();
    ctx.font = `20px ${MONO}`; ctx.fillStyle = `rgb(162,119,255)`;
    ctx.fillText('MODEL  (swappable)', PICK.x + 26, PICK.y + 46);
    const prev = MODELS.indexOf(MODELS[ORDER[(c + 2) % 3]]);
    const cur = ORDER[c];
    const hy = (i: number) => PICK.y + 70 + i * 76;
    const hlY = hy(prev) + (hy(cur) - hy(prev)) * ease(seg(lt, 0, .45));
    rr(ctx, PICK.x + 16, hlY, PICK.w - 32, 64, 12);
    ctx.fillStyle = `rgba(${P},.18)`; ctx.fill();
    MODELS.forEach((mm, i) => {
      icon(ctx, assets[mm.key], PICK.x + 34, hy(i) + 14, 36);
      ctx.font = `28px ${SANS}`; ctx.fillStyle = i === cur ? TEXT : GRAY;
      ctx.fillText(mm.name, PICK.x + 88, hy(i) + 43);
    });

    // Dashed link from the pill to the picker.
    ctx.beginPath();
    ctx.moveTo(px + pw / 2, iy + 16);
    ctx.bezierCurveTo(px + pw / 2, iy - 80, PICK.x - 80, hy(cur) + 32, PICK.x, hlY + 32);
    ctx.setLineDash([8, 8]); ctx.strokeStyle = `rgba(${P},.8)`; ctx.lineWidth = 3; ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = base;
  }
  return { loop: LOOP, still: 4.6, draw };
};

export default modelHarness;
