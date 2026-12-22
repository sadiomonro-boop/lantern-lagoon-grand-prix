// Lantern Lagoon circuit geometry: one closed spline, a boardwalk shortcut,
// item-box rows, boost pads and seeded shoreline dressing.
export const TRACK_WIDTH = 216;
export const SHORTCUT_WIDTH = 96;
export const WORLD = { w: 2520, h: 1720 };
export const START_IDX = 40; // on the south straight, grid behind, items ahead

const CONTROL = [
  [520, 1330], [1120, 1350], [1680, 1270], [2060, 1060], [2170, 720],
  [1980, 430], [1560, 540], [1260, 390], [900, 300], [520, 390],
  [300, 660], [350, 1020],
];
const PER_SEGMENT = 40;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return { x: f(p0[0], p1[0], p2[0], p3[0]), y: f(p0[1], p1[1], p2[1], p3[1]) };
}

function buildSamples() {
  const pts = [];
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i + CONTROL.length - 1) % CONTROL.length];
    const p1 = CONTROL[i], p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < PER_SEGMENT; j++) pts.push(catmull(p0, p1, p2, p3, j / PER_SEGMENT));
  }
  pts.forEach((p, i) => {
    const n = pts[(i + 1) % pts.length], q = pts[(i + pts.length - 1) % pts.length];
    const dx = n.x - q.x, dy = n.y - q.y, len = Math.hypot(dx, dy) || 1;
    p.tx = dx / len; p.ty = dy / len; p.nx = -p.ty; p.ny = p.tx;
    p.angle = Math.atan2(p.ty, p.tx);
    p.curve = 0;
  });
  pts.forEach((p, i) => {
    const a = pts[(i + pts.length - 6) % pts.length], b = pts[(i + 6) % pts.length];
    let d = b.angle - a.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    p.curve = Math.abs(d);
  });
  return pts;
}

export const SAMPLES = buildSamples();
export const N = SAMPLES.length;
export const wrapIdx = (i) => ((Math.round(i) % N) + N) % N;
export const sampleAt = (i) => SAMPLES[wrapIdx(i)];

export function pointAt(idx, lateral = 0) {
  const s = sampleAt(idx);
  return { x: s.x + s.nx * lateral, y: s.y + s.ny * lateral, angle: s.angle };
}

// The risky boardwalk: a narrow plank chord cutting the lagoon bend between
// the east hairpin and the north straight. Boost pads reward committing to it.
export const SHORTCUT = (() => {
  const a = pointAt(5 * PER_SEGMENT - 6, -30);
  const b = pointAt(7 * PER_SEGMENT + 14, 20);
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 90 };
  return { a, b, mid };
})();

export function shortcutPoint(t) {
  const { a, b, mid } = SHORTCUT, u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * mid.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * mid.y + t * t * b.y,
  };
}

export function distanceToShortcut(x, y) {
  let best = 1e9, bestT = 0;
  for (let i = 0; i <= 24; i++) {
    const p = shortcutPoint(i / 24);
    const d = Math.hypot(x - p.x, y - p.y);
    if (d < best) { best = d; bestT = i / 24; }
  }
  return { dist: best, t: bestT };
}

// Nearest centreline sample near a kart's last known index (windowed search
// keeps 8 karts cheap and lets the shortcut rejoin register as progress).
export function nearestSample(x, y, hint) {
  let best = hint, bestD = 1e18;
  for (let o = -95; o <= 95; o++) {
    const i = wrapIdx(hint + o), s = SAMPLES[i];
    const d = (x - s.x) ** 2 + (y - s.y) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

export function surfaceAt(x, y, hint) {
  const near = nearestSample(x, y, hint);
  const cut = distanceToShortcut(x, y);
  const onCut = cut.dist < SHORTCUT_WIDTH / 2;
  const onRoad = near.dist < TRACK_WIDTH / 2;
  return { idx: near.idx, roadDist: near.dist, cutDist: cut.dist, onCut, onRoad, paved: onRoad || onCut };
}

// Item boxes in rows across the racing line: one row just past the start
// straight (visible on the grid), then one per sector so comebacks stay live.
export const ITEM_ROWS = [74, 160, 248, 336, 424];
export function buildItemBoxes() {
  const boxes = [];
  for (const idx of ITEM_ROWS) {
    for (const lat of [-64, 0, 64]) {
      const p = pointAt(idx, lat);
      boxes.push({ x: p.x, y: p.y, idx, timer: 0, spin: (idx + lat) * 0.37 });
    }
  }
  return boxes;
}

// Boost pads sit on apexes and along the boardwalk: the fast line pays.
export const BOOST_PADS = [
  { idx: 148, lat: -38 }, { idx: 238, lat: 34 }, { idx: 332, lat: -30 }, { idx: 430, lat: 40 },
];
export function padPositions() {
  const pads = BOOST_PADS.map((p) => ({ ...pointAt(p.idx, p.lat), angle: sampleAt(p.idx).angle }));
  for (const t of [0.3, 0.62]) {
    const p = shortcutPoint(t), q = shortcutPoint(Math.min(1, t + 0.05));
    pads.push({ x: p.x, y: p.y, angle: Math.atan2(q.y - p.y, q.x - p.x) });
  }
  return pads;
}

// Deterministic shoreline dressing, kept clear of the racing surface.
export function buildDressing(seed = 7) {
  let s = seed * 2654435761 >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const palms = [], rocks = [], lanterns = [], buoys = [], lilies = [];
  for (let i = 0; i < N; i += 7) {
    const side = rnd() > 0.5 ? 1 : -1;
    const off = TRACK_WIDTH / 2 + 55 + rnd() * 150;
    const p = pointAt(i + rnd() * 5, side * off);
    if (p.x < 40 || p.y < 40 || p.x > WORLD.w - 40 || p.y > WORLD.h - 40) continue;
    if (distanceToShortcut(p.x, p.y).dist < 110) continue;
    const roll = rnd();
    if (roll < 0.52) palms.push({ x: p.x, y: p.y, r: 20 + rnd() * 16, lean: rnd() * 6.28 });
    else if (roll < 0.78) rocks.push({ x: p.x, y: p.y, r: 12 + rnd() * 20, rot: rnd() * 6.28 });
    else lanterns.push({ x: p.x, y: p.y, hue: rnd() });
  }
  for (let i = 0; i < 46; i++) {
    const x = 120 + rnd() * (WORLD.w - 240), y = 110 + rnd() * (WORLD.h - 220);
    if (nearestSample(x, y, Math.floor(rnd() * N)).dist < TRACK_WIDTH) continue;
    if (distanceToShortcut(x, y).dist < 130) continue;
    (rnd() > 0.45 ? lilies : buoys).push({ x, y, r: 8 + rnd() * 14, ph: rnd() * 6.28 });
  }
  // Lantern strings over the start straight.
  const strings = [];
  for (const idx of [12, 32, 52, 72]) {
    const a = pointAt(idx, -TRACK_WIDTH / 2 - 26), b = pointAt(idx, TRACK_WIDTH / 2 + 26);
    strings.push({ a, b });
  }
  return { palms, rocks, lanterns, buoys, lilies, strings };
}
