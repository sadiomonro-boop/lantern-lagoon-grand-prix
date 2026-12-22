// Race state: grid, laps, checkpoints, live positions and the results table.
import { N, START_IDX, pointAt, buildItemBoxes, padPositions, buildDressing } from './track-layout.js';
import { makeKart } from './kart-physics.js';

export const TOTAL_LAPS = 3;
// Grid order by kart index: the player starts 5th and has to earn the win.
const GRID = [4, 1, 6, 2, 0, 5, 3, 7];

export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function createRace(seed = 1) {
  const rnd = seededRandom(seed * 7919 + 13);
  const karts = [];
  GRID.forEach((kartIndex, slot) => {
    const row = Math.floor(slot / 2), col = slot % 2;
    const idx = START_IDX - 15 - row * 11;
    const spot = pointAt(idx, col === 0 ? -50 : 50);
    karts[kartIndex] = makeKart(kartIndex, slot, { ...spot, idx: ((idx % N) + N) % N });
    karts[kartIndex].lap = 0; // lap 1 begins at the first line crossing
    karts[kartIndex].progress = idx - START_IDX;
  });
  const state = {
    phase: 'title', // title -> countdown -> racing -> finished
    time: 0, countdown: 3.6, seed, rnd,
    karts, boxes: buildItemBoxes(), pads: padPositions(),
    hazards: [], projectiles: [], particles: [], floaters: [],
    dressing: buildDressing(seed), message: '', messageTimer: 0,
    finishOrder: [], camera: { x: 700, y: 1240, zoom: 0.82 }, shake: 0,
  };
  updatePositions(state);
  return state;
}

export function startCountdown(state) {
  state.phase = 'countdown';
  state.countdown = 3.6;
  state.time = 0;
}

// Progress is measured in centreline samples; crossing the line backwards
// across the wrap point is how a lap registers (checkpoints are the four
// sector gates a kart must pass in order, so cutting the infield can't farm
// laps: progress only counts through the nearest-sample window).
export function updateProgress(state, kart) {
  const prev = kart.lastIdx, now = kart.idx;
  if (prev < START_IDX && prev > START_IDX - 80 && now >= START_IDX && now < START_IDX + 80 && state.phase === 'racing') {
    if (kart.lap >= TOTAL_LAPS && !kart.finished) {
      kart.finished = true;
      kart.finishTime = state.time;
      state.finishOrder.push(kart.i);
    } else if (!kart.finished) {
      kart.lap += 1;
      const lapTime = state.time - kart.lapStart;
      if (lapTime > 5 && (kart.bestLap === 0 || lapTime < kart.bestLap)) kart.bestLap = lapTime;
      kart.lapStart = state.time;
      if (kart.isPlayer) {
        state.message = kart.lap === TOTAL_LAPS ? 'FINAL LAP!' : kart.lap > 1 ? `LAP ${kart.lap} / ${TOTAL_LAPS}` : 'GO!';
        state.messageTimer = 1.8;
      }
    }
  }
  kart.lastIdx = now;
  kart.progress = (kart.lap - 1) * N + (now - START_IDX + N) % N + (kart.finished ? N * 2 : 0);
}

export function updatePositions(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  state.standings = sorted;
  return sorted;
}

export function playerWrongWay(state) {
  const p = state.karts[0];
  return state.phase === 'racing' && Math.cos(p.angle) * Math.cos(p.trackAngle || 0)
    + Math.sin(p.angle) * Math.sin(p.trackAngle || 0) < -0.55
    && Math.hypot(p.vx, p.vy) > 60;
}

export function resultsTable(state) {
  return updatePositions(state).map((kart) => ({
    position: kart.position, name: kart.name, color: kart.color,
    time: kart.finished ? kart.finishTime : null,
    bestLap: kart.bestLap || null, isPlayer: kart.isPlayer,
  }));
}

export const formatTime = (t) => {
  if (t === null || t === undefined) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};
