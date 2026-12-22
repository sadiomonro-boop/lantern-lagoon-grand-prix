// Lantern Lagoon Grand Prix — entry point and race loop.
// Title -> countdown lights on the grid -> 3 laps vs 7 rivals -> results.
import { createRace, startCountdown, updateProgress, updatePositions } from './race-state.js';
import { surfaceAt, sampleAt, WORLD } from './track-layout.js';
import { stepKart, separateKarts, shorelineBounce, speedOf } from './kart-physics.js';
import { aiControls } from './rival-ai.js';
import { useItem, stepItems, ITEMS } from './items.js';
import { drawWorld } from './render-track.js';
import { drawActors, spawnParticles, stepParticles } from './render-karts.js';
import { drawHud, drawTitle, drawResults, VIEW } from './hud.js';
import { attachInput, playerControls, takeClicks, clickedIn } from './input.js';
import { ensureAudio, engineSound, toggleMute, sfx } from './audio.js';
import { applyShot } from './shot-states.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const shot = params.get('shot');

let state = createRace(seed);
if (shot) applyShot(state, shot);
let startButton = null, restartButton = null, itemSlot = null;
let itemWasDown = false, restartWasDown = false, muteWasDown = false;
let lastCountdownBeep = 9, driftSfxTimer = 0, finishedAt = 0;

attachInput(canvas, ensureAudio);

function resetRace() {
  state = createRace(seed + Math.floor(Math.random() * 1000));
  lastCountdownBeep = 9;
  finishedAt = 0;
}

function floater(kart, text, color = '#ffffff') {
  state.floaters.push({ x: kart.x, y: kart.y - 64, text, color, life: 1.25 });
}

function handleEvents(events) {
  for (const ev of events) {
    const kart = ev.kart;
    if (ev.type === 'pickup') {
      if (kart.isPlayer) { sfx.pickup(); floater(kart, `${ITEMS[ev.item].icon} ${ITEMS[ev.item].name}`, '#ffe45e'); }
      spawnParticles(state, kart.x, kart.y, 16, ['#ffe45e', '#ff9f1c'], 150, 0.5, 5);
    } else if (ev.type === 'spin') {
      if (kart.isPlayer || ev.source) sfx.spin();
      floater(kart, '💫 SPUN OUT!', '#ff8fa3');
      spawnParticles(state, kart.x, kart.y, 30, ['#ffd23f', '#ffffff'], 210, 0.6, 6);
      if (kart.isPlayer) state.shake = 9;
    } else if (ev.type === 'blocked') {
      sfx.blocked(); floater(kart, '🫧 BLOCKED!', '#6ee7ff');
    } else if (ev.type === 'shrugged') {
      floater(kart, '⭐ UNTOUCHABLE', '#ffe45e');
    } else if (ev.type === 'boost' || ev.type === 'surge') {
      if (kart.isPlayer) sfx.boost();
      floater(kart, ev.type === 'surge' ? '⭐ STARFRUIT SURGE!' : '🔥 EMBER BOOST!', '#ffb703');
    } else if (ev.type === 'shield') {
      if (kart.isPlayer) sfx.shield();
      floater(kart, '🫧 SHIELD UP', '#6ee7ff');
    } else if (ev.type === 'seeker') {
      if (kart.isPlayer) sfx.seeker();
      floater(kart, '🏮 SEEKER AWAY!', '#ffb703');
    } else if (ev.type === 'drop') {
      if (kart.isPlayer) sfx.drop();
      floater(kart, '🌰 ACORN DROPPED', '#e8b07d');
    }
  }
}

function stepRace(dt) {
  const events = [];
  const controls = playerControls();
  state.time += dt;
  state.messageTimer = Math.max(0, state.messageTimer - dt);

  for (const kart of state.karts) {
    const surface = surfaceAt(kart.x, kart.y, kart.idx);
    kart.idx = surface.idx;
    kart.trackAngle = sampleAt(surface.idx).angle;
    let ctl;
    if (kart.isPlayer) {
      ctl = controls;
      if (controls.item && !itemWasDown) useItem(state, kart, events);
    } else {
      ctl = aiControls(state, kart, dt);
      if (ctl.useItem) useItem(state, kart, events);
    }
    const kartEvents = [];
    stepKart(kart, kart.finished ? { throttle: 0.35, steer: ctl.steer, drift: false } : ctl, surface, dt, kartEvents);
    surface.sample = sampleAt(surface.idx);
    shorelineBounce(kart, surface, kartEvents);
    for (const name of kartEvents) {
      if (name === 'boost1' || name === 'boost2') {
        if (kart.isPlayer) { sfx.boost(); floater(kart, name === 'boost2' ? 'DRIFT BOOST ×2!' : 'DRIFT BOOST!', name === 'boost2' ? '#ff8fa3' : '#6ee7ff'); }
        spawnParticles(state, kart.x, kart.y, 22, name === 'boost2' ? ['#ff8fa3', '#ffd23f'] : ['#6ee7ff', '#ffffff'], 190, 0.5, 5);
      }
      if (name === 'thud' && kart.isPlayer) { sfx.thud(); state.shake = Math.max(state.shake, 6); }
    }
    // Boost pads on apexes and the boardwalk.
    if (kart.padCooldown <= 0 && speedOf(kart) > 60) {
      for (const pad of state.pads) {
        if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52) {
          kart.boost = Math.max(kart.boost, 0.95);
          kart.padCooldown = 2.5;
          if (kart.isPlayer) { sfx.pad(); floater(kart, '⚡ BOOST PAD!', '#ffd23f'); }
          spawnParticles(state, pad.x, pad.y, 18, ['#ffb703', '#fff3b0'], 180, 0.45, 5);
          break;
        }
      }
    }
    if (kart.drifting) {
      const tier = kart.driftCharge > 1.35 ? ['#ff8fa3', '#ff5d8f'] : kart.driftCharge > 0.55 ? ['#6ee7ff', '#4cc9f0'] : ['#ffffff', '#ffe9b8'];
      spawnParticles(state, kart.x - Math.cos(kart.angle) * 24, kart.y - Math.sin(kart.angle) * 24, 3, tier, 130, 0.4, 4.5);
      if (kart.isPlayer) {
        driftSfxTimer -= dt;
        if (driftSfxTimer <= 0) { sfx.drift(); driftSfxTimer = 0.22; }
      }
    }
    if (kart.offroad && speedOf(kart) > 90) {
      spawnParticles(state, kart.x, kart.y + 10, 2, ['#e8cf9f', '#bfefff'], 90, 0.5, 5);
    }
    const prevLap = kart.lap, wasFinished = kart.finished;
    updateProgress(state, kart);
    if (kart.isPlayer && kart.lap !== prevLap) sfx.lap();
    if (kart.isPlayer && kart.finished && !wasFinished) {
      state.phase = 'finished';
      finishedAt = state.time;
      sfx.fanfare();
      spawnParticles(state, kart.x, kart.y - 40, 170,
        ['#ffd23f', '#ff8fa3', '#6ee7ff', '#7cfc9a'], 380, 1.8, 6, 300);
    }
  }
  separateKarts(state.karts);
  stepItems(state, dt, events);
  handleEvents(events);
  updatePositions(state);
  itemWasDown = controls.item;
}

function stepCountdown(dt) {
  state.countdown -= dt;
  const stage = state.countdown > 2.6 ? 3 : state.countdown > 1.7 ? 2 : state.countdown > 0.8 ? 1 : 0;
  if (stage !== lastCountdownBeep) {
    lastCountdownBeep = stage;
    sfx.beep(stage === 0);
    if (stage === 0) {
      state.phase = 'racing';
      state.time = 0;
      for (const kart of state.karts) kart.lapStart = 0;
      state.message = 'GO!';
      state.messageTimer = 0.9;
    }
  }
}

function updateCamera(dt) {
  const player = state.karts[0];
  let tx, ty, tz;
  if (state.phase === 'title' || state.phase === 'countdown') {
    tx = 990; ty = 1262; tz = 0.86;
  } else {
    const look = 90;
    tx = player.x + Math.cos(player.angle) * look;
    ty = player.y + Math.sin(player.angle) * look;
    tz = 0.92 - Math.min(0.14, speedOf(player) / 5200);
  }
  const k = Math.min(1, dt * 4.2);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
  state.camera.zoom += (tz - state.camera.zoom) * Math.min(1, dt * 2);
  state.shake = Math.max(0, state.shake - dt * 26);
}

function handleClicksAndKeys() {
  const controls = playerControls();
  if (controls.mute && !muteWasDown) toggleMute();
  muteWasDown = controls.mute;
  if (shot) { takeClicks(); return; }
  for (const click of takeClicks()) {
    ensureAudio();
    if (state.phase === 'title' && clickedIn(click, startButton)) startCountdown(state);
    else if (state.phase === 'finished' && clickedIn(click, restartButton)) { resetRace(); startCountdown(state); }
    else if (state.phase === 'racing' && clickedIn(click, itemSlot)) {
      const events = [];
      useItem(state, state.karts[0], events);
      handleEvents(events);
    }
  }
  if (state.phase === 'title' && controls.start) { ensureAudio(); startCountdown(state); }
  if (controls.restart && !restartWasDown && state.phase !== 'title') { resetRace(); startCountdown(state); }
  restartWasDown = controls.restart;
}

function render(time) {
  const cam = state.camera;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b2536';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
  ctx.translate(VIEW.w / 2 + shakeX, VIEW.h / 2 + shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawWorld(ctx, state, cam, time);
  drawActors(ctx, state, time);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // Dusk vignette.
  const grad = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  grad.addColorStop(0, 'rgba(20,8,40,0)');
  grad.addColorStop(1, 'rgba(20,8,40,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (state.phase === 'title') {
    itemSlot = drawHud(ctx, state, time);
    startButton = drawTitle(ctx, state, time);
  } else if (state.phase === 'finished') {
    restartButton = drawResults(ctx, state);
  } else {
    itemSlot = drawHud(ctx, state, time);
  }
  void WORLD;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  handleClicksAndKeys();
  if (!shot) {
    if (state.phase === 'countdown') stepCountdown(dt);
    else if (state.phase === 'racing' || state.phase === 'finished') stepRace(dt);
    updateCamera(dt);
  }
  // Shot poses stay frozen exactly as arranged; only time-based bobbing,
  // glow pulses and name tags animate, so renders are deterministic.
  const player = state.karts[0];
  engineSound(Math.min(1, speedOf(player) / 560), player.drifting, state.phase === 'racing');
  render(time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

document.getElementById('status').textContent =
  'Lantern Lagoon Grand Prix. Press Enter or click Start Race. Drive with arrow keys or WASD, hold Shift to drift, Space to use an item.';
