// Heads-up display: giant lap/position numerals, minimap with live dots,
// standings tower, item slot, countdown lights, title and results panels.
import { SAMPLES, WORLD, START_IDX, shortcutPoint } from './track-layout.js';
import { ITEMS } from './items.js';
import { TOTAL_LAPS, formatTime, resultsTable, playerWrongWay } from './race-state.js';
import { speedOf } from './kart-physics.js';

export const VIEW = { w: 1280, h: 720 };
const FONT = 'system-ui, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(14,10,28,0.72)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,233,184,0.35)'; ctx.stroke();
}

function bigLabel(ctx, text, x, y, size, color = '#ffffff', align = 'left') {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(4, size / 9);
  ctx.strokeStyle = 'rgba(16,10,28,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x, y, w, h, 14);
  const sx = (wx) => x + 14 + (wx / WORLD.w) * (w - 28);
  const sy = (wy) => y + 12 + (wy / WORLD.h) * (h - 24);
  ctx.beginPath();
  SAMPLES.forEach((s, i) => { if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y)); });
  ctx.closePath();
  ctx.lineWidth = 13; ctx.strokeStyle = '#f6ead2'; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.lineWidth = 9; ctx.strokeStyle = '#55456f'; ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const p = shortcutPoint(i / 20);
    if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y));
  }
  ctx.lineWidth = 4; ctx.strokeStyle = '#d9a05b'; ctx.stroke();
  const f = SAMPLES[START_IDX];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx(f.x) - 3, sy(f.y) - 9, 6, 18);
  for (const kart of state.karts) {
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fillStyle = kart.color; ctx.fill();
    ctx.lineWidth = kart.isPlayer ? 3.5 : 2;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(10,8,20,0.8)';
    ctx.stroke();
  }
}

function drawStandings(ctx, state) {
  panel(ctx, 18, 118, 172, 8 * 27 + 16, 14);
  state.standings.forEach((kart, i) => {
    const y = 118 + 22 + i * 27;
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.roundRect(30, y - 9, 16, 18, 4); ctx.fill();
    ctx.font = `800 17px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#f2ecff';
    ctx.fillText(`${i + 1}. ${kart.name}`, 54, y);
    if (kart.finished) ctx.fillText('🏁', 156, y);
  });
}

function drawItemSlot(ctx, state, time) {
  const player = state.karts[0];
  const x = VIEW.w - 196, y = VIEW.h - 178, w = 178, h = 160;
  panel(ctx, x, y, w, h, 18);
  ctx.font = `800 16px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('ITEM · SPACE / CLICK', x + w / 2, y + 22);
  if (player.item) {
    const item = ITEMS[player.item];
    const bob = Math.sin(time * 4) * 4;
    ctx.save();
    ctx.shadowColor = item.color; ctx.shadowBlur = 24;
    ctx.font = '76px system-ui, sans-serif';
    ctx.fillText(item.icon, x + w / 2, y + 82 + bob);
    ctx.restore();
    ctx.font = `900 21px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(item.name, x + w / 2, y + 136);
  } else {
    ctx.font = '52px system-ui, sans-serif';
    ctx.globalAlpha = 0.45;
    ctx.fillText('?', x + w / 2, y + 80);
    ctx.globalAlpha = 1;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillStyle = '#cfc6ea';
    ctx.fillText('grab a ? box', x + w / 2, y + 136);
  }
  return { x, y, w, h };
}

export function drawHud(ctx, state, time) {
  const player = state.karts[0];
  panel(ctx, 18, 16, 330, 88, 16);
  bigLabel(ctx, `LAP ${Math.max(1, Math.min(player.lap, TOTAL_LAPS))}/${TOTAL_LAPS}`, 38, 46, 44, '#ffd23f');
  bigLabel(ctx, `⏱ ${formatTime(state.time)}`, 38, 84, 24, '#ffffff');
  panel(ctx, VIEW.w / 2 - 128, 16, 256, 88, 16);
  const ordinal = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH'][player.position - 1];
  bigLabel(ctx, `POS ${ordinal}`, VIEW.w / 2, 48, 48, player.position === 1 ? '#7CFC9A' : '#ffffff', 'center');
  bigLabel(ctx, `of 8 racers`, VIEW.w / 2, 86, 19, '#cfc6ea', 'center');
  drawMinimap(ctx, state, VIEW.w - 316, 16, 298, 196);
  drawStandings(ctx, state);
  const slot = drawItemSlot(ctx, state, time);
  // Speedometer + controls strip.
  panel(ctx, 18, VIEW.h - 96, 250, 78, 16);
  bigLabel(ctx, `${Math.round(speedOf(player) * 0.38)}`, 44, VIEW.h - 60, 46, '#ffffff');
  bigLabel(ctx, 'km/h', 150, VIEW.h - 44, 20, '#cfc6ea');
  if (player.drifting) {
    const tier = player.driftCharge > 1.35 ? 2 : player.driftCharge > 0.55 ? 1 : 0;
    bigLabel(ctx, tier === 2 ? 'DRIFT BOOST ×2!' : tier === 1 ? 'DRIFT BOOST!' : 'DRIFTING…',
      VIEW.w / 2, VIEW.h - 52, 34, tier === 2 ? '#ff8fa3' : tier === 1 ? '#6ee7ff' : '#ffe9b8', 'center');
  }
  ctx.font = `700 17px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText('Arrows / WASD drive · SHIFT drift (release = boost) · SPACE item · R restart · M mute',
    VIEW.w / 2 - 90, VIEW.h - 20);
  if (playerWrongWay(state)) {
    bigLabel(ctx, '⚠ WRONG WAY!', VIEW.w / 2, 170, 52, '#ff5d5d', 'center');
  }
  if (state.messageTimer > 0 && state.phase === 'racing') {
    bigLabel(ctx, state.message, VIEW.w / 2, 190, 64, '#ffd23f', 'center');
  }
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  return slot;
}

function drawCountdown(ctx, state) {
  const lit = state.countdown > 2.6 ? 1 : state.countdown > 1.7 ? 2 : state.countdown > 0.8 ? 3 : 0;
  panel(ctx, VIEW.w / 2 - 150, 128, 300, 104, 20);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(VIEW.w / 2 - 84 + i * 84, 172, 32, 0, Math.PI * 2);
    ctx.fillStyle = lit === 0 ? '#2ee66b' : i < lit ? '#ff4040' : '#3a3348';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = i < lit || lit === 0 ? 24 : 0;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke();
  }
  bigLabel(ctx, lit === 0 ? 'GO!' : 'READY…', VIEW.w / 2, 268, 54, lit === 0 ? '#2ee66b' : '#ffffff', 'center');
}

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(10,18,38,0.42)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, VIEW.w / 2 - 430, 92, 860, 500, 28);
  bigLabel(ctx, '🏮 LANTERN LAGOON', VIEW.w / 2, 168, 66, '#ffd23f', 'center');
  bigLabel(ctx, 'GRAND PRIX', VIEW.w / 2, 232, 66, '#ff8fa3', 'center');
  ctx.font = `600 23px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2ecff';
  const lines = [
    '8 karts · 3 laps around a dusk lagoon · one very risky boardwalk shortcut',
    'Hold SHIFT through a bend to drift, release for a two-tier boost.',
    'Grab ? boxes: Ember Boost 🔥 · Bubble Shield 🫧 · Acorn Drop 🌰',
    'Lantern Seeker 🏮 homes in · Starfruit Surge ⭐ saves last place.',
    'Arrows / WASD drive · SPACE uses your item · click works too.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.w / 2, 302 + i * 38));
  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx.save();
  ctx.translate(VIEW.w / 2, 532);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#2ee66b';
  ctx.beginPath(); ctx.roundRect(-190, -36, 380, 72, 18); ctx.fill();
  ctx.fillStyle = '#0c2b16';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText('▶  START RACE', 0, 2);
  ctx.restore();
  void state;
  return { x: VIEW.w / 2 - 190, y: 496, w: 380, h: 72 };
}

export function drawResults(ctx, state) {
  const rows = resultsTable(state);
  const player = state.karts[0];
  const won = player.position === 1;
  ctx.fillStyle = 'rgba(10,14,32,0.18)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  bigLabel(ctx, won ? '🏆 YOU WIN!' : `🏁 FINISH — ${['1ST', '2ND', '3RD', '4TH', '5TH', '6TH', '7TH', '8TH'][player.position - 1]}`,
    920, 72, 62, won ? '#ffd23f' : '#ffffff', 'center');
  panel(ctx, 920 - 330, 132, 660, 430, 24);
  ctx.font = `800 20px ${FONT}`;
  ctx.fillStyle = '#ffe9b8'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('POS', 920 - 290, 168);
  ctx.fillText('RACER', 920 - 190, 168);
  ctx.fillText('TIME', 920 + 60, 168);
  ctx.fillText('BEST LAP', 920 + 190, 168);
  rows.forEach((row, i) => {
    const y = 206 + i * 42;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.22)';
      ctx.beginPath(); ctx.roundRect(920 - 306, y - 19, 612, 38, 10); ctx.fill();
    }
    ctx.fillStyle = row.color;
    ctx.beginPath(); ctx.roundRect(920 - 292, y - 12, 24, 24, 6); ctx.fill();
    ctx.font = `900 24px ${FONT}`;
    ctx.fillStyle = row.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.fillText(`${row.position}`, 920 - 252, y);
    ctx.fillText(row.name, 920 - 190, y);
    ctx.font = `700 23px ${FONT}`;
    ctx.fillText(formatTime(row.time), 920 + 60, y);
    ctx.fillText(formatTime(row.bestLap), 920 + 190, y);
  });
  ctx.fillStyle = '#2ee66b';
  ctx.beginPath(); ctx.roundRect(920 - 170, 592, 340, 62, 16); ctx.fill();
  ctx.fillStyle = '#0c2b16';
  ctx.font = `900 30px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('↻  RACE AGAIN (R)', 920, 624);
  return { x: 920 - 170, y: 592, w: 340, h: 62 };
}
