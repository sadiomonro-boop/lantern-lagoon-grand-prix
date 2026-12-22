// Pickup items, weighted by race position so last place gets a comeback
// tool and first place mostly gets defence. Every item reads at a glance.
export const ITEMS = {
  ember: { name: 'Ember Boost', icon: '🔥', color: '#ff7b33', blurb: 'A burst of flame speed' },
  bubble: { name: 'Bubble Shield', icon: '🫧', color: '#6ee7ff', blurb: 'Blocks one hit' },
  acorn: { name: 'Acorn Drop', icon: '🌰', color: '#c98a4b', blurb: 'Dropped behind: spin trap' },
  seeker: { name: 'Lantern Seeker', icon: '🏮', color: '#ffb703', blurb: 'Homes on the kart ahead' },
  starfruit: { name: 'Starfruit Surge', icon: '⭐', color: '#ffe45e', blurb: 'Rare: fast + untouchable' },
};

// position 1..8, rnd 0..1 -> item key
export function rollItem(position, rnd) {
  const table = position <= 2
    ? [['acorn', 0.34], ['bubble', 0.66], ['ember', 0.92], ['seeker', 1]]
    : position <= 5
      ? [['ember', 0.34], ['seeker', 0.58], ['bubble', 0.78], ['acorn', 0.95], ['starfruit', 1]]
      : [['seeker', 0.34], ['ember', 0.62], ['starfruit', 0.78], ['bubble', 0.9], ['acorn', 1]];
  for (const [key, edge] of table) if (rnd < edge) return key;
  return 'ember';
}

export function useItem(state, kart, events) {
  if (!kart.item || kart.spin > 0 || kart.finished) return false;
  const key = kart.item;
  kart.item = null;
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  if (key === 'ember') { kart.boost = Math.max(kart.boost, 1.25); events.push({ type: 'boost', kart }); }
  if (key === 'bubble') { kart.shield = 9; events.push({ type: 'shield', kart }); }
  if (key === 'starfruit') { kart.surge = 5; kart.boost = Math.max(kart.boost, 4.2); events.push({ type: 'surge', kart }); }
  if (key === 'acorn') {
    state.hazards.push({
      x: kart.x - fx * 44, y: kart.y - fy * 44, owner: kart.i, age: 0, life: 22,
    });
    events.push({ type: 'drop', kart });
  }
  if (key === 'seeker') {
    const target = kartAhead(state, kart);
    state.projectiles.push({
      x: kart.x + fx * 40, y: kart.y + fy * 40,
      vx: fx * 288, vy: fy * 288, owner: kart.i,
      target: target ? target.i : -1, life: 7, wobble: Math.random() * 6.28,
    });
    events.push({ type: 'seeker', kart });
  }
  return true;
}

export function kartAhead(state, kart) {
  let best = null, bestGap = 1e18;
  for (const other of state.karts) {
    if (other === kart || other.finished) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && gap < bestGap) { bestGap = gap; best = other; }
  }
  return best;
}

// Returns true when the hit lands (shield/surge swallow it instead).
export function applyHit(state, kart, events, source) {
  if (kart.spin > 0 || kart.finished) return false;
  if (kart.surge > 0) { events.push({ type: 'shrugged', kart, source }); return false; }
  if (kart.shield > 0) {
    kart.shield = 0;
    events.push({ type: 'blocked', kart, source });
    return false;
  }
  kart.spin = 1.05;
  kart.spinDir = kart.i % 2 ? -1 : 1;
  kart.boost = 0;
  events.push({ type: 'spin', kart, source });
  return true;
}

export function stepItems(state, dt, events) {
  for (const box of state.boxes) {
    box.timer = Math.max(0, box.timer - dt);
    box.spin += dt * 2.4;
    if (box.timer > 0) continue;
    for (const kart of state.karts) {
      if (kart.item || kart.finished) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 38) {
        kart.item = rollItem(kart.position, state.rnd());
        kart.itemTimer = 1.2 + state.rnd() * 2.6;
        box.timer = 6;
        events.push({ type: 'pickup', kart, item: kart.item });
        break;
      }
    }
  }
  for (const hz of state.hazards) {
    hz.age += dt;
    if (hz.age < 0.7) continue;
    for (const kart of state.karts) {
      if (kart.i === hz.owner || kart.finished) continue;
      if (Math.hypot(kart.x - hz.x, kart.y - hz.y) < 34) {
        hz.life = 0;
        applyHit(state, kart, events, 'acorn');
        break;
      }
    }
  }
  state.hazards = state.hazards.filter((h) => h.age < h.life);
  for (const pr of state.projectiles) {
    pr.life -= dt;
    pr.wobble += dt * 9;
    const target = state.karts[pr.target];
    if (target && !target.finished) {
      const dx = target.x - pr.x, dy = target.y - pr.y, d = Math.hypot(dx, dy) || 1;
      const turn = 2.9 * dt, cur = Math.atan2(pr.vy, pr.vx); // lazy homing: a hard drift can shake it
      let want = Math.atan2(dy, dx), diff = want - cur;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const ang = cur + Math.max(-turn, Math.min(turn, diff));
      const sp = Math.min(442, Math.hypot(pr.vx, pr.vy) + 130 * dt);
      pr.vx = Math.cos(ang) * sp; pr.vy = Math.sin(ang) * sp;
      if (d < 40) {
        pr.life = 0;
        applyHit(state, target, events, 'seeker');
      }
    }
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
  }
  state.projectiles = state.projectiles.filter((p) => p.life > 0);
}
