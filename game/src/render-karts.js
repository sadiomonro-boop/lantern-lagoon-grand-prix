// Kart, particle and projectile rendering. Karts are chunky top-down toys
// with a driver helmet, spoiler and racing stripe, distinct by colour.
import { speedOf } from './kart-physics.js';

function drawKartBody(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow sells the slight top-down tilt.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(5, 8, 30, 19, kart.angle, 0, Math.PI * 2); ctx.fill();
  if (kart.isPlayer) {
    const pulse = 1 + Math.sin(time * 5) * 0.06;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 0, 42 * pulse, 32 * pulse, kart.angle, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.rotate(kart.angle);
  // Boost flames behind the exhausts.
  if (kart.boost > 0 || kart.surge > 0) {
    const flame = 40 + Math.sin(time * 34 + kart.i) * 11 + speedOf(kart) * 0.06;
    for (const side of [-10, 10]) {
      const grad = ctx.createLinearGradient(-24, side, -24 - flame, side);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff9f1c'); grad.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-22, side - 7); ctx.lineTo(-24 - flame, side); ctx.lineTo(-22, side + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels (front pair turns with the steering).
  ctx.fillStyle = '#17181d';
  for (const [wx, wy, front] of [[17, -20, 1], [17, 20, 1], [-17, -21, 0], [-17, 21, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.42);
    ctx.beginPath(); ctx.roundRect(-10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#3c4048';
    ctx.beginPath(); ctx.roundRect(-6, -3, 12, 6, 3); ctx.fill();
    ctx.fillStyle = '#17181d';
    ctx.restore();
  }
  // Body shell with nose, side pods and spoiler.
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.roundRect(-30, -17, 16, 34, 5); ctx.fill(); // spoiler slab
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.quadraticCurveTo(30, -15, 12, -17);
  ctx.lineTo(-20, -18);
  ctx.quadraticCurveTo(-30, -17, -30, -8);
  ctx.lineTo(-30, 8);
  ctx.quadraticCurveTo(-30, 17, -20, 18);
  ctx.lineTo(12, 17);
  ctx.quadraticCurveTo(30, 15, 32, 0);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,14,30,0.55)'; ctx.stroke();
  // Racing stripe + nose lantern.
  ctx.fillStyle = kart.trim;
  ctx.fillRect(-26, -5, 52, 10);
  ctx.save();
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(29, 0, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Cockpit and driver helmet.
  ctx.fillStyle = '#241a33';
  ctx.beginPath(); ctx.ellipse(-4, 0, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.arc(-1, 0, 10, -0.85, 0.85); ctx.lineTo(-1, 0); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Name tag + position pip, upright regardless of heading.
  ctx.save();
  ctx.translate(kart.x, kart.y - 44);
  ctx.font = '800 15px system-ui, sans-serif';
  const label = kart.isPlayer ? '▼ YOU' : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? '#ffffff' : 'rgba(16,12,28,0.72)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -13, w, 24, 8); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#8a2be2' : '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0);
  ctx.restore();

  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const r = 46 + Math.sin(time * 6 + kart.i) * 3;
    const grad = ctx.createRadialGradient(-12, -14, 6, 0, 0, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.5)');
    grad.addColorStop(0.7, 'rgba(110,231,255,0.18)');
    grad.addColorStop(1, 'rgba(110,231,255,0.55)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(190,245,255,0.95)'; ctx.stroke();
    ctx.restore();
  }
  if (kart.surge > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = '#ffe45e';
    ctx.font = '22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 5; i++) {
      const a = time * 4 + i * 1.256;
      ctx.fillText('✦', Math.cos(a) * 44, Math.sin(a) * 36);
    }
    ctx.restore();
  }
  if (kart.spin > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 66);
    ctx.font = '24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.09;
      ctx.fillText('⭐', Math.cos(a) * 26, Math.sin(a) * 9);
    }
    ctx.restore();
  }
}

export function spawnParticles(state, x, y, count, color, speed, life, size, gravity = 0) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - gravity,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      color: Array.isArray(color) ? color[i % color.length] : color,
      size: size * (0.6 + Math.random() * 0.8), gravity,
    });
  }
  if (state.particles.length > 900) state.particles.splice(0, state.particles.length - 900);
}

export function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += p.gravity * dt;
    p.vx *= Math.exp(-1.6 * dt); p.vy *= Math.exp(-0.4 * dt);
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.life -= dt; f.y -= 44 * dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
}

export function drawActors(ctx, state, time) {
  for (const hz of state.hazards) {
    ctx.save();
    ctx.translate(hz.x, hz.y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(3, 5, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.font = '36px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🌰', 0, 0);
    ctx.strokeStyle = 'rgba(255,90,60,0.8)'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]); ctx.lineDashOffset = -time * 30;
    ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKartBody(ctx, kart, time);
  for (const pr of state.projectiles) {
    ctx.save();
    ctx.translate(pr.x, pr.y + Math.sin(pr.wobble) * 4);
    ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 26;
    ctx.font = '42px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🏮', 0, 0);
    ctx.restore();
    spawnTrail(state, pr);
  }
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const f of state.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20,12,30,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color || '#ffffff';
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

let trailTick = 0;
function spawnTrail(state, pr) {
  if ((trailTick++ & 1) === 0) return;
  state.particles.push({
    x: pr.x, y: pr.y, vx: -pr.vx * 0.08, vy: -pr.vy * 0.08,
    life: 0.4, maxLife: 0.4, color: '#ffcf5c', size: 5, gravity: 0,
  });
}
