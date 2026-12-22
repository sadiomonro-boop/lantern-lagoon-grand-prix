// Deterministic screenshot poses (?shot=grid|drift|items|finish&seed=n).
// Each pose arranges the real race state, then the normal renderer draws it:
// no mock-ups, the same code a player sees.
import { pointAt, shortcutPoint, sampleAt } from './track-layout.js';
import { spawnParticles } from './render-karts.js';
import { updatePositions } from './race-state.js';

function place(kart, idx, lateral, speed = 0) {
  const p = pointAt(idx, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.idx = ((Math.round(idx) % 480) + 480) % 480;
  kart.lastIdx = kart.idx;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
}

function confetti(state, cx, cy) {
  spawnParticles(state, cx, cy, 150,
    ['#ffd23f', '#ff8fa3', '#6ee7ff', '#7cfc9a', '#ff9f1c'], 340, 1.6, 6, 260);
  for (const p of state.particles) { p.x += (Math.random() - 0.5) * 700; p.y -= Math.random() * 240; }
}

export function applyShot(state, shot) {
  const [player, mira, orin, pip, juniper, basil, coral, tide] = state.karts;
  state.shot = shot;
  if (shot === 'grid') {
    state.phase = 'countdown';
    state.countdown = 1.2; // two red lights lit, one to go
    state.time = 0;
    state.camera = { x: 990, y: 1262, zoom: 0.86 };
    return;
  }
  state.phase = 'racing';
  if (shot === 'drift') {
    // Player mid-drift on the east hairpin, tier-2 sparks flying, the
    // boardwalk shortcut sign and planks in frame, rivals on the main line.
    state.time = 38.3;
    place(player, 188, 40, 390);
    player.angle += 0.52;
    player.drifting = true; player.driftCharge = 1.7; player.driftDir = 1;
    player.boost = 0.9; player.item = 'seeker'; player.lap = 2;
    place(mira, 202, -44, 350); mira.lap = 2;
    place(orin, 178, -52, 360); orin.lap = 2;
    place(pip, 216, 26, 330); pip.lap = 2;
    place(juniper, 174, 44, 320); juniper.lap = 2;
    place(basil, 160, -20, 310); basil.lap = 2;
    place(coral, 146, 52, 300); coral.lap = 2;
    place(tide, 132, -46, 295); tide.lap = 2;
    const cut = shortcutPoint(0.12);
    state.camera = { x: (player.x + cut.x) / 2 + 60, y: (player.y + cut.y) / 2 + 40, zoom: 0.8 };
    for (let i = 0; i < 5; i++) {
      spawnParticles(state, player.x - 18 - i * 17, player.y + 22 + i * 13, 22,
        ['#ff8fa3', '#ffd23f', '#ffffff'], 150, 0.9, 6.5);
    }
    spawnParticles(state, player.x - 44, player.y, 44, ['#ff9f1c', '#ffe45e'], 180, 0.8, 8.5);
    state.message = '';
    state.messageTimer = 0;
  }
  if (shot === 'items') {
    // The seeker has just spun Mira; the player's bubble shield is up and
    // an acorn waits on the racing line behind.
    state.time = 64.6;
    place(player, 124, -38, 360);
    player.shield = 6; player.item = 'ember'; player.lap = 3;
    place(mira, 112, 44, 60);
    mira.spin = 0.72; mira.spinDir = -1; mira.angle += 2.4; mira.lap = 3;
    place(orin, 100, -54, 345); orin.lap = 3;
    place(pip, 142, -40, 350); pip.lap = 3;
    place(juniper, 94, -54, 330); juniper.lap = 3;
    place(basil, 82, 30, 315); basil.lap = 3;
    place(coral, 70, -30, 305); coral.lap = 3;
    place(tide, 58, 52, 290); tide.lap = 3;
    const acornSpot = pointAt(106, 6);
    state.hazards.push({ x: acornSpot.x, y: acornSpot.y, owner: 4, age: 2, life: 22 });
    const seekerSpot = pointAt(117, 30);
    state.projectiles.push({
      x: seekerSpot.x, y: seekerSpot.y, vx: 300, vy: 40,
      owner: 0, target: 1, life: 3, wobble: 1.2,
    });
    spawnParticles(state, mira.x, mira.y, 52, ['#ffd23f', '#ffb703', '#ffffff'], 240, 0.9, 6.5);
    state.camera = { x: player.x + 30, y: player.y - 10, zoom: 0.82 };
    state.message = 'SEEKER HIT!';
    state.messageTimer = 2;
  }
  if (shot === 'finish') {
    // Player crosses the checkered line first under the gantry, confetti in
    // the air, rivals still racing behind, results about to appear.
    state.time = 86.4;
    place(player, 47, -14, 420);
    player.lap = 3; player.boost = 1; player.item = null;
    player.finished = true; player.finishTime = 86.4; player.bestLap = 27.2;
    state.finishOrder = [0];
    const rivals = [mira, orin, pip, juniper, basil, coral, tide];
    rivals.forEach((kart, i) => {
      place(kart, 34 - i * 6, i % 2 ? 46 : -46, 350 - i * 9);
      kart.lap = 3; kart.bestLap = 27.8 + i * 0.45;
      kart.finished = true; kart.finishTime = 88.1 + i * 1.2;
    });
    state.phase = 'finished';
    state.camera = { x: 1320, y: 1246, zoom: 0.86 };
    confetti(state, player.x - 40, player.y - 110);
    state.message = '';
    state.messageTimer = 0;
  }
  for (const kart of state.karts) {
    kart.progress = (kart.lap - 1) * 480 + ((kart.idx - 40 + 480) % 480) + (kart.finished ? 960 : 0);
    kart.trackAngle = sampleAt(kart.idx).angle;
  }
  updatePositions(state);
}
