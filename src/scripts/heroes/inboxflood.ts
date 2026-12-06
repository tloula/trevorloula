/**
 * "Email: A Horribly Abused Communication Tool": a coworker's email lands in the inbox
 * and gets buried by automated notifications within the hour. Then the automated mail
 * moves to a separate feed of verified senders and the inbox is people again.
 */
import {
  DIM, GRAY, MONO, P, PURPLE, SANS, TEXT,
  check, clear, ease, easeIO, hud, lerp, loopAlpha, pad2, rr, seg,
  type HeroFactory,
} from './kit';

const LOOP = 14.5;
const LIST_X = 100, LIST_W = 980, LIST_Y = 196, ROW = 100, LIST_BOTTOM = 1040;
const FEED_X = 1180, FEED_W = 640, FEED_Y = 230, FEED_ROW = 41;
const SORT_AT = 8.4, SORT_STEP = .14;

type Mail = { from: string; subject: string; preview: string; color: string; human?: boolean; star?: boolean; at: number; min: number };

const auto = (from: string, subject: string, preview: string, color: string) => ({ from, subject, preview, color });
// Automated senders, in the order they arrive.
const FLOOD = [
  auto('Azure DevOps', 'Build succeeded: release-pipeline #4821', 'Triggered by a scheduled run on main', '#3b6fb6'),
  auto('GitHub', '[platform/api] Run failed: integration-tests', 'The job exceeded the maximum execution time', '#6e7681'),
  auto('Jira', '[PLAT-2291] Status changed to In Review', 'A teammate changed the status of this issue', '#2f6fd1'),
  auto('Learning Portal', 'Reminder: Required training due in 7 days', 'You have 2 incomplete courses assigned', '#b8742a'),
  auto('IT Security', 'Action required: Review your sign-in activity', 'We noticed a sign-in from a new device', '#b5443f'),
  auto('Calendar', 'Updated invitation: Weekly sync', 'This event has been changed', '#2b8a6e'),
  auto('ServiceNow', 'INC0928341 has been updated', 'Work notes were added to your incident', '#4f8a3c'),
  auto('Dependabot', 'Bump express from 4.21.1 to 4.21.2', 'Bumps express. Release notes, commits', '#6e7681'),
  auto('Monitoring', 'Alert resolved: High CPU on api-03', 'Condition no longer met for 5 minutes', '#8b5a9e'),
  auto('Expenses', 'Your report is awaiting approval', 'Report "November travel" was submitted', '#a0782b'),
  auto('Engineering Digest', 'This week in engineering', '12 new posts from across the org', '#5c6bc0'),
  auto('GitHub', '[platform/web] Review requested', 'A pull request is waiting on your review', '#6e7681'),
  auto('Survey Team', 'How was your experience?', 'Tell us about your recent support ticket', '#3f8f9a'),
  auto('Azure DevOps', 'Build failed: nightly-validation #1177', 'Stage "Tests" failed after 41 minutes', '#3b6fb6'),
  auto('HR Portal', 'Open enrollment closes Friday', 'Review your benefit elections', '#9a5f8a'),
  auto('Jira', '[PLAT-2307] You were mentioned', 'A teammate mentioned you in a comment', '#2f6fd1'),
];

// Arrival times accelerate: the flood gets faster the longer you look away.
const MAILS: Mail[] = [
  { from: 'Priya Natarajan', subject: 'Notes from Tuesday', preview: 'Here is what we agreed on for the migration', color: '#7d5ab5', human: true, at: -1, min: -38 },
  { ...auto('Workday', 'Reminder: Submit your timesheet', 'Your timesheet for this week is due', '#c0612b'), at: -1, min: -21 },
  { ...auto('Teams', 'You have 4 unread messages', 'Catch up on your chats', '#5059c9'), at: -1, min: -9 },
  { from: 'Jordan Reyes', subject: 'Can you look at this before Friday?', preview: 'I need your sign-off on the rollout plan', color: '#2e8b57', human: true, star: true, at: .9, min: 0 },
];
{
  let at = 2.1, gap = .62, min = 2;
  for (const f of FLOOD) {
    MAILS.push({ ...f, at, min });
    at += gap; gap = Math.max(.24, gap * .88);
    min += 3 + (min % 2);
  }
}
const STAR = MAILS.findIndex((m) => m.star);
const LAST_MIN = MAILS[MAILS.length - 1].min;

// Automated mail leaves the inbox newest-first, and lands in the feed in that order.
const LEAVE = new Map<number, number>();
MAILS.map((m, i) => ({ m, i })).filter(({ m }) => !m.human)
  .sort((a, b) => b.m.min - a.m.min)
  .forEach(({ i }, k) => LEAVE.set(i, k));

const clock = (min: number) => {
  const total = 9 * 60 + 2 + min;
  const h = Math.floor(total / 60), m = total % 60;
  return `${h > 12 ? h - 12 : h}:${pad2(m)} ${h >= 12 ? 'PM' : 'AM'}`;
};

const inboxFlood: HeroFactory = (ctx) => {
  const arrived = (i: number, t: number) => MAILS[i].at < 0 ? 1 : ease(seg(t, MAILS[i].at, .4));
  const leaving = (i: number, t: number) => LEAVE.has(i) ? easeIO(seg(t, SORT_AT + LEAVE.get(i)! * SORT_STEP, .6)) : 0;
  /** How much of a row this mail takes up in the inbox right now. */
  const presence = (i: number, t: number) => arrived(i, t) * (1 - leaving(i, t));
  /** Inbox y for mail i: one row for every newer mail still in the inbox. */
  const rowY = (i: number, t: number) => {
    let y = LIST_Y;
    for (let j = 0; j < MAILS.length; j++) if (MAILS[j].min > MAILS[i].min) y += ROW * presence(j, t);
    return y;
  };

  function avatar(m: Mail, cx: number, cy: number, r: number) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = m.color; ctx.fill();
    const initials = m.from.split(' ').map((w) => w[0]).slice(0, 2).join('');
    ctx.font = `600 ${Math.round(r * .78)}px ${SANS}`; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.fillText(initials, cx, cy + r * .28); ctx.textAlign = 'left';
  }

  function fit(text: string, maxW: number) {
    if (ctx.measureText(text).width <= maxW) return text;
    let s = text;
    while (s.length && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }

  function row(m: Mail, y: number, a: number, t: number) {
    if (a <= 0 || y > LIST_BOTTOM || y + ROW < LIST_Y) return;
    const base = ctx.globalAlpha;
    ctx.globalAlpha = base * a;
    const star = m.star;
    rr(ctx, LIST_X, y + 4, LIST_W, ROW - 8, 4);
    ctx.fillStyle = star ? `rgba(${P},.12)` : '#0c0c0f'; ctx.fill();
    if (star) {
      ctx.lineWidth = 2; ctx.strokeStyle = `rgba(${P},.75)`; ctx.stroke();
      ctx.shadowColor = `rgba(${P},.5)`; ctx.shadowBlur = 24;
      ctx.stroke(); ctx.shadowBlur = 0; ctx.shadowColor = 'transparent';
    }
    // Unread bar.
    ctx.fillStyle = star ? PURPLE : `rgba(${P},.55)`;
    ctx.fillRect(LIST_X, y + 4, 5, ROW - 8);
    avatar(m, LIST_X + 58, y + ROW / 2, 28);
    const tx = LIST_X + 106;
    ctx.font = `600 26px ${SANS}`; ctx.fillStyle = TEXT; ctx.fillText(m.from, tx, y + 40);
    ctx.font = `22px ${MONO}`; ctx.fillStyle = GRAY; ctx.textAlign = 'right';
    ctx.fillText(clock(m.min), LIST_X + LIST_W - 28, y + 40); ctx.textAlign = 'left';
    ctx.font = `23px ${SANS}`; ctx.fillStyle = star ? '#e9e1ff' : '#c9c9cf';
    const subj = fit(m.subject, 520);
    ctx.fillText(subj, tx, y + 74);
    const sw = ctx.measureText(subj + '  ').width;
    ctx.font = `21px ${SANS}`; ctx.fillStyle = DIM;
    ctx.fillText(fit(m.preview, LIST_W - 160 - sw), tx + sw, y + 74);
    ctx.globalAlpha = base;
    void t;
  }

  function feedRow(m: Mail, x: number, y: number, a: number, chip: number) {
    if (a <= 0) return;
    const base = ctx.globalAlpha;
    ctx.globalAlpha = base * a;
    // While in flight it is a solid card, so overlapping rows stay readable.
    if (chip > 0) {
      ctx.globalAlpha = base * a * chip;
      rr(ctx, x - 6, y - 2, FEED_W - 4, FEED_ROW + 4, 6);
      ctx.fillStyle = '#16161b'; ctx.fill();
      ctx.strokeStyle = `rgba(${P},.45)`; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.globalAlpha = base * a;
    }
    avatar(m, x + 22, y + FEED_ROW / 2, 14);
    ctx.font = `600 19px ${SANS}`; ctx.fillStyle = TEXT;
    const from = fit(m.from, 170);
    ctx.fillText(from, x + 48, y + 29);
    ctx.font = `19px ${SANS}`; ctx.fillStyle = GRAY;
    ctx.fillText(fit(m.subject, FEED_W - 48 - 186 - 150), x + 48 + 186, y + 29);
    ctx.font = `16px ${MONO}`; ctx.fillStyle = DIM; ctx.textAlign = 'right';
    ctx.fillText('Unsubscribe', x + FEED_W - 22, y + 29); ctx.textAlign = 'left';
    ctx.globalAlpha = base;
  }

  function draw(t: number) {
    clear(ctx);
    ctx.globalAlpha = loopAlpha(t, LOOP);
    const base = ctx.globalAlpha;

    // Inbox header with a live count.
    let count = 0;
    MAILS.forEach((_, i) => { count += presence(i, t); });
    ctx.font = `600 40px ${SANS}`; ctx.fillStyle = TEXT; ctx.fillText('Inbox', LIST_X, 140);
    const cw = ctx.measureText('Inbox').width;
    const label = String(Math.round(count));
    ctx.font = `600 22px ${MONO}`;
    const bw = ctx.measureText(label).width + 26;
    rr(ctx, LIST_X + cw + 18, 112, bw, 36, 18); ctx.fillStyle = `rgba(${P},.25)`; ctx.fill();
    ctx.fillStyle = '#d9ccff'; ctx.textAlign = 'center'; ctx.fillText(label, LIST_X + cw + 18 + bw / 2, 137); ctx.textAlign = 'left';
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(LIST_X, 176); ctx.lineTo(LIST_X + LIST_W, 176); ctx.stroke();

    // Rows, clipped to the list.
    ctx.save();
    ctx.beginPath(); ctx.rect(LIST_X - 30, LIST_Y - 6, LIST_W + 60, LIST_BOTTOM - LIST_Y + 6); ctx.clip();
    MAILS.forEach((m, i) => {
      const y = rowY(i, t) - (1 - arrived(i, t)) * 40;
      const lv = leaving(i, t);
      row(m, y, arrived(i, t) * (1 - ease(lv * 2.2)), t);
    });
    ctx.restore();

    // Feed of verified notifications slides in once sorting starts.
    const feedIn = ease(seg(t, SORT_AT - .45, .6));
    if (feedIn > 0) {
      ctx.globalAlpha = base * feedIn;
      const fx = FEED_X + (1 - feedIn) * 40;
      const fh = FEED_ROW * LEAVE.size + 96;
      rr(ctx, fx, FEED_Y - 76, FEED_W, fh, 6);
      ctx.fillStyle = '#0a0a0a'; ctx.fill();
      ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.font = `600 28px ${SANS}`; ctx.fillStyle = TEXT; ctx.fillText('Notifications', fx + 24, FEED_Y - 30);
      ctx.font = `20px ${MONO}`; ctx.fillStyle = PURPLE; ctx.textAlign = 'right';
      ctx.fillText('verified senders', fx + FEED_W - 24, FEED_Y - 31); ctx.textAlign = 'left';
      check(ctx, fx + FEED_W - 24 - ctx.measureText('verified senders').width - 20, FEED_Y - 38, 18, PURPLE, 3);
      ctx.globalAlpha = base;
    }

    // Automated mail flies from its inbox row to its slot in the feed.
    for (const [i, k] of LEAVE) {
      const p = leaving(i, t);
      if (p <= 0) continue;
      const fromY = rowY(i, t) + (ROW - FEED_ROW) / 2;
      const toY = FEED_Y + k * FEED_ROW;
      feedRow(MAILS[i], lerp(LIST_X + 40, FEED_X + 8, p), lerp(fromY, toY, p), ease(p * 3) * feedIn, 1 - seg(p, .8, .2));
    }

    // HUD: how long the coworker's email has been sitting there, and how deep it is.
    const hudA = 1 - ease(seg(t, SORT_AT - .9, .4));
    if (hudA > 0) {
      ctx.globalAlpha = base * hudA;
      let above = 0;
      MAILS.forEach((m, i) => { if (m.min > MAILS[STAR].min) above += arrived(i, t); });
      let minutes = 0;
      MAILS.forEach((m) => { if (m.at >= 0 && m.min > 0 && t >= m.at) minutes = m.min; });
      if (t > MAILS[MAILS.length - 1].at) minutes = lerp(LAST_MIN, LAST_MIN + 4, seg(t, MAILS[MAILS.length - 1].at, 1));
      const started = t >= MAILS[STAR].at;
      hud(ctx, 'SINCE JORDAN EMAILED', started ? `${Math.floor(minutes)} min` : '-', 1820, 84, TEXT, 'right');
      hud(ctx, 'EMAILS ABOVE IT', started ? String(Math.round(above)) : '-', 1820, 244, Math.round(above) >= 8 ? '#ff8a8a' : TEXT, 'right');
      ctx.globalAlpha = base;
    }
  }

  return { loop: LOOP, still: 12.8, draw };
};

export default inboxFlood;
