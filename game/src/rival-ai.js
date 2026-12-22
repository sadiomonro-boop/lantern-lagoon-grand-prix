// Rival drivers: each follows the racing line with its own lane, skill and
// temper, brakes for curvature, drifts the hairpins, uses items, and now and
// then commits to the boardwalk shortcut.
import { pointAt, sampleAt, shortcutPoint, N } from './track-layout.js';
import { forwardSpeed } from './kart-physics.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Mild rubber-banding keeps the pack honest without teleporting anyone:
// far behind the player a rival finds a little pace, far ahead it lifts.
export function rubberBand(state, kart) {
  const player = state.karts[0];
  const gap = (player.progress - kart.progress) / N; // laps behind player
  return Math.max(0.94, Math.min(1.07, 1 + gap * 0.16));
}

export function aiControls(state, kart, dt) {
  const speed = Math.max(0, forwardSpeed(kart));
  const look = 16 + speed * 0.075;
  // Shortcut commitment: from the east hairpin, some rivals cut the lagoon.
  const nearCutEntry = kart.idx > 184 && kart.idx < 205;
  if (nearCutEntry && kart.cutPlan === undefined) {
    kart.cutPlan = state.rnd() < 0.3 + kart.aggression * 0.25;
  }
  if (kart.idx > 300 || kart.idx < 150) kart.cutPlan = undefined;
  let target;
  if (kart.cutPlan && kart.idx >= 188 && kart.idx < 292) {
    const t = Math.max(0, Math.min(1, (kart.idx - 188) / 104));
    target = shortcutPoint(Math.min(1, t + 0.14));
  } else {
    const wobble = Math.sin(state.time * 0.35 + kart.i * 1.7) * 16;
    target = pointAt(kart.idx + look, kart.lane + wobble);
  }
  // Swerve around a dropped acorn spotted just ahead on the racing line.
  for (const hz of state.hazards) {
    const dx = hz.x - kart.x, dy = hz.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    if (ahead > 20 && ahead < 150 && Math.abs(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) < 46) {
      target = { x: hz.x - Math.sin(kart.angle) * 74, y: hz.y + Math.cos(kart.angle) * 74 };
    }
  }
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  const diff = angleDiff(want, kart.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.1));

  const aheadCurve = sampleAt(kart.idx + 26).curve + sampleAt(kart.idx + 44).curve;
  let targetSpeed = (kart.cutPlan && kart.idx >= 188 && kart.idx < 292)
    ? 332
    : 368 - Math.min(178, aheadCurve * 272);
  targetSpeed *= kart.skill * rubberBand(state, kart);
  if (kart.offroad) targetSpeed = Math.min(targetSpeed, 240);
  const throttle = speed < targetSpeed ? 1 : (speed > targetSpeed + 55 ? -0.7 : 0.25);

  // Drift the tight bends when carrying speed, release on exit for boost.
  const drifting = Math.abs(diff) > 0.42 && speed > 218 && aheadCurve > 0.34;
  kart.topSpeedFactor = kart.skill * rubberBand(state, kart);

  // Item use: shields up when threatened, seekers fired at a visible rival,
  // acorns dropped when someone is close behind, boosts on straights.
  kart.itemTimer -= dt;
  let useItemNow = false;
  if (kart.item && kart.itemTimer <= 0 && kart.spin <= 0) {
    const ahead = state.karts.some((o) => o !== kart && o.progress > kart.progress && o.progress - kart.progress < 90);
    const behind = state.karts.some((o) => o !== kart && kart.progress > o.progress && kart.progress - o.progress < 55);
    if (kart.item === 'seeker') useItemNow = ahead;
    else if (kart.item === 'acorn') useItemNow = behind || state.rnd() < 0.01;
    else if (kart.item === 'bubble') useItemNow = kart.shield <= 0;
    else useItemNow = aheadCurve < 0.3;
    if (useItemNow) kart.itemTimer = 2;
  }
  return { throttle, steer, drift: drifting, useItem: useItemNow };
}
