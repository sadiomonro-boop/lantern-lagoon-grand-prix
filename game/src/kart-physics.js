// Arcade kart physics: velocity-vector grip model so drifting is a real
// slide you hold with intent, then cash in as a two-tier boost.
export const RACERS = [
  { name: 'YOU', color: '#ffd23f', trim: '#e4572e', helmet: '#fff3d6' },
  { name: 'MIRA', color: '#ef476f', trim: '#8e1e46', helmet: '#ffe3ec' },
  { name: 'ORIN', color: '#06d6a0', trim: '#046c54', helmet: '#d8fff2' },
  { name: 'PIP', color: '#4cc9f0', trim: '#1d5f8a', helmet: '#e3f6ff' },
  { name: 'JUNIPER', color: '#9b5de5', trim: '#4c1d95', helmet: '#f1e6ff' },
  { name: 'BASIL', color: '#80ed99', trim: '#1b6b3a', helmet: '#eaffea' },
  { name: 'CORAL', color: '#ff8fa3', trim: '#9d2c4a', helmet: '#fff0f3' },
  { name: 'TIDE', color: '#f15bb5', trim: '#6d124f', helmet: '#ffe6f6' },
];

export function makeKart(i, gridSlot, spot) {
  return {
    i, name: RACERS[i].name, color: RACERS[i].color, trim: RACERS[i].trim,
    helmet: RACERS[i].helmet, isPlayer: i === 0, gridSlot,
    x: spot.x, y: spot.y, angle: spot.angle, vx: 0, vy: 0,
    idx: spot.idx, lap: 1, progress: 0, position: gridSlot + 1,
    item: null, shield: 0, surge: 0, boost: 0, spin: 0, spinDir: 1,
    drifting: false, driftCharge: 0, driftDir: 0, offroad: false,
    finished: false, finishTime: 0, bestLap: 0, lapStart: 0, lastIdx: spot.idx,
    skill: i === 0 ? 1 : 0.9 + ((i * 37) % 10) / 55, aggression: ((i * 53) % 10) / 10,
    lane: ((i * 29) % 7 - 3) * 22, itemTimer: 0, padCooldown: 0, thud: 0,
    wheelSpin: 0, steerVis: 0,
  };
}

export const speedOf = (k) => Math.hypot(k.vx, k.vy);
export const forwardSpeed = (k) => k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle);

const MAX_SPEED = 352, BOOST_SPEED = 512, OFFROAD_SPEED = 142;

// controls: { throttle:-1..1, steer:-1..1, drift:boolean }
// events: array collecting 'boost1' | 'boost2' | 'thud' for sound/particles.
export function stepKart(k, controls, surface, dt, events) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  const fwd = k.vx * fx + k.vy * fy;
  const latX = k.vx - fx * fwd, latY = k.vy - fy * fwd;
  k.offroad = !surface.paved;
  k.steerVis += (controls.steer - k.steerVis) * Math.min(1, dt * 10);

  if (k.spin > 0) {
    // A hit spins the kart exactly one full turn, then hands control back.
    k.spin = Math.max(0, k.spin - dt);
    k.angle += k.spinDir * (Math.PI * 2 / 1.05) * dt;
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
    k.drifting = false; k.driftCharge = 0;
    k.x += k.vx * dt; k.y += k.vy * dt;
    return;
  }

  const wantDrift = controls.drift && Math.abs(controls.steer) > 0.22 && fwd > 175 && !k.offroad;
  if (wantDrift && !k.drifting) { k.drifting = true; k.driftDir = Math.sign(controls.steer); k.driftCharge = 0; }
  if (k.drifting) {
    if (!controls.drift || fwd < 120) {
      if (k.driftCharge > 1.35) { k.boost = Math.max(k.boost, 1.15); events.push('boost2'); }
      else if (k.driftCharge > 0.55) { k.boost = Math.max(k.boost, 0.65); events.push('boost1'); }
      k.drifting = false; k.driftCharge = 0;
    } else {
      k.driftCharge = Math.min(2, k.driftCharge + dt * (0.75 + Math.abs(controls.steer) * 0.45));
    }
  }

  const boosting = k.boost > 0 || k.surge > 0;
  k.boost = Math.max(0, k.boost - dt);
  k.surge = Math.max(0, k.surge - dt);
  k.shield = Math.max(0, k.shield - dt);
  k.padCooldown = Math.max(0, k.padCooldown - dt);

  const cap = k.offroad && !boosting ? OFFROAD_SPEED : (boosting ? BOOST_SPEED : MAX_SPEED) * (k.topSpeedFactor || 1);
  let accel = 0;
  if (controls.throttle > 0) accel = 302 * controls.throttle * (fwd < cap ? 1 : 0.12);
  else if (controls.throttle < 0) accel = fwd > 12 ? -520 : -190;
  if (boosting) accel += 486;
  k.vx += fx * accel * dt; k.vy += fy * accel * dt;

  // Steering authority grows with speed, then eases at the top end; a drift
  // turns harder and points the nose inside the slide.
  const speedFactor = Math.min(1, Math.abs(fwd) / 176) * (1 - Math.min(0.3, Math.abs(fwd) / 2600));
  const turnRate = (k.drifting ? 2.65 : 1.95) * speedFactor;
  k.angle += controls.steer * turnRate * dt * (fwd < -8 ? -1 : 1);

  // Grip: kill lateral velocity fast on tarmac, slowly while drifting, and
  // let sand/water drag everything down.
  const grip = k.drifting ? 1.55 : 8.5;
  const keep = Math.exp(-grip * dt);
  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  const nf = k.vx * nfx + k.vy * nfy;
  const nlx = (k.vx - nfx * nf) * keep, nly = (k.vy - nfy * nf) * keep;
  k.vx = nfx * nf + nlx; k.vy = nfy * nf + nly;
  const drag = k.offroad ? 1.5 : 0.32;
  const dk = Math.exp(-drag * dt);
  k.vx *= dk; k.vy *= dk;
  const sp = speedOf(k), hardCap = boosting ? BOOST_SPEED + 60 : MAX_SPEED + 90;
  if (sp > hardCap) { k.vx *= hardCap / sp; k.vy *= hardCap / sp; }

  k.x += k.vx * dt; k.y += k.vy * dt;
  k.wheelSpin += fwd * dt * 0.09;
  void latX; void latY;
}

// Soft shoreline wall: stray too far from any surface and the kart bumps
// back toward the circuit instead of sailing across the lagoon.
export function shorelineBounce(k, surface, events) {
  const limit = surface.onCut ? 118 : 205;
  const dist = Math.min(surface.roadDist, surface.cutDist + 40);
  if (dist <= limit) return;
  const s = surface.sample;
  if (!s) return;
  const dx = s.x - k.x, dy = s.y - k.y, d = Math.hypot(dx, dy) || 1;
  k.x += (dx / d) * (dist - limit) * 0.7;
  k.y += (dy / d) * (dist - limit) * 0.7;
  const into = k.vx * (dx / d) + k.vy * (dy / d);
  if (into < 0) { k.vx -= 1.5 * into * (dx / d); k.vy -= 1.5 * into * (dy / d); }
  k.vx *= 0.55; k.vy *= 0.55;
  if (k.thud <= 0) { events.push('thud'); k.thud = 0.5; }
}

// Kart-on-kart: gentle shove apart, heavier kart wins a little.
export function separateKarts(karts) {
  for (let a = 0; a < karts.length; a++) {
    for (let b = a + 1; b < karts.length; b++) {
      const A = karts[a], B = karts[b];
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2, ux = dx / d, uy = dy / d;
        A.x -= ux * push; A.y -= uy * push;
        B.x += ux * push; B.y += uy * push;
        const rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy;
        if (rel < 0) {
          A.vx += ux * rel * 0.42; A.vy += uy * rel * 0.42;
          B.vx -= ux * rel * 0.42; B.vy -= uy * rel * 0.42;
        }
      }
    }
  }
}
