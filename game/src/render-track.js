// World rendering: dusk lagoon water, sand shores, the circuit ribbon with
// clear edges, the plank boardwalk shortcut, start gantry and dressing.
import { SAMPLES, N, TRACK_WIDTH, SHORTCUT_WIDTH, START_IDX, shortcutPoint, pointAt, WORLD } from './track-layout.js';

function traceCentreline(ctx) {
  ctx.beginPath();
  SAMPLES.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath();
}

function strokeRibbon(ctx, width, style) {
  traceCentreline(ctx);
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();
}

function drawWater(ctx, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  grad.addColorStop(0, '#12455e');
  grad.addColorStop(0.55, '#0d5a66');
  grad.addColorStop(1, '#0a3d55');
  ctx.fillStyle = grad;
  ctx.fillRect(cam.x - 900, cam.y - 620, 1800, 1240);
  // Drifting dusk sparkle bands on the water.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = '#ffd9a0';
  for (let i = 0; i < 26; i++) {
    const y = ((i * 173 + time * 14) % WORLD.h);
    const x = (i * 389) % WORLD.w;
    ctx.beginPath();
    ctx.ellipse(x, y, 70 + (i % 5) * 26, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShortcut(ctx) {
  const pts = [];
  for (let i = 0; i <= 28; i++) pts.push(shortcutPoint(i / 28));
  const trace = () => {
    ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  };
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  trace(); ctx.lineWidth = SHORTCUT_WIDTH + 26; ctx.strokeStyle = '#e8cf9f'; ctx.stroke();
  trace(); ctx.lineWidth = SHORTCUT_WIDTH; ctx.strokeStyle = '#9a6a3f'; ctx.stroke();
  trace(); ctx.lineWidth = SHORTCUT_WIDTH - 14; ctx.strokeStyle = '#b07f4a'; ctx.stroke();
  // Plank seams + rope rails so the shortcut reads as a boardwalk, not road.
  ctx.strokeStyle = 'rgba(70,42,18,0.55)';
  ctx.lineWidth = 3;
  for (let i = 1; i < 28; i++) {
    const p = pts[i], q = pts[i + 1] || p;
    const ang = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(ang) * SHORTCUT_WIDTH / 2, p.y + Math.sin(ang) * SHORTCUT_WIDTH / 2);
    ctx.lineTo(p.x - Math.cos(ang) * SHORTCUT_WIDTH / 2, p.y - Math.sin(ang) * SHORTCUT_WIDTH / 2);
    ctx.stroke();
  }
  for (const side of [-1, 1]) {
    ctx.beginPath();
    pts.forEach((p, i) => {
      const q = pts[Math.min(28, i + 1)], r = pts[Math.max(0, i - 1)];
      const ang = Math.atan2(q.y - r.y, q.x - r.x) + Math.PI / 2;
      const x = p.x + Math.cos(ang) * side * (SHORTCUT_WIDTH / 2 - 4);
      const y = p.y + Math.sin(ang) * side * (SHORTCUT_WIDTH / 2 - 4);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.lineWidth = 5; ctx.strokeStyle = '#f4e3bb'; ctx.stroke();
  }
  const sign = shortcutPoint(0.04);
  ctx.save();
  ctx.translate(sign.x, sign.y - 66);
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(-64, -20, 128, 36);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', 0, -1);
  ctx.restore();
}

function drawFinishLine(ctx) {
  const s = SAMPLES[START_IDX];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const rows = 3, cols = 9, cellW = 15, cellH = TRACK_WIDTH / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14161c' : '#f7f7f2';
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -TRACK_WIDTH / 2 + c * cellH, cellW, cellH);
    }
  }
  ctx.restore();
  // Gantry posts + banner over the line.
  const a = pointAt(START_IDX, -TRACK_WIDTH / 2 - 22), b = pointAt(START_IDX, TRACK_WIDTH / 2 + 22);
  ctx.strokeStyle = '#2b1c3f'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.fillStyle = '#ffcf5c';
  for (const p of [a, b]) { ctx.beginPath(); ctx.arc(p.x, p.y, 13, 0, Math.PI * 2); ctx.fill(); }
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
  ctx.rotate(s.angle + Math.PI / 2);
  ctx.fillStyle = '#2b1c3f';
  ctx.fillRect(-118, -19, 236, 38);
  ctx.fillStyle = '#ffe9b8';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('🏮 START · FINISH', 0, 1);
  ctx.restore();
}

function drawPadsAndBoxes(ctx, state, time) {
  for (const pad of state.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffb703';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 26 - 12, -30); ctx.lineTo(i * 26 + 16, 0); ctx.lineTo(i * 26 - 12, 30);
      ctx.lineTo(i * 26 - 2, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const box of state.boxes) {
    if (box.timer > 0) continue;
    const bob = Math.sin(time * 3 + box.spin) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(box.spin) * 0.22);
    ctx.shadowColor = 'rgba(255,190,60,0.9)';
    ctx.shadowBlur = 18;
    const grad = ctx.createLinearGradient(-24, -24, 24, 24);
    grad.addColorStop(0, '#ffe45e'); grad.addColorStop(0.55, '#ff9f1c'); grad.addColorStop(1, '#ff6b9d');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-25, -25, 50, 50, 11); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff6d8'; ctx.stroke();
    ctx.fillStyle = '#5b2a00';
    ctx.font = '900 34px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawDressing(ctx, state, time) {
  const d = state.dressing;
  for (const lily of d.lilies) {
    ctx.fillStyle = 'rgba(46,160,90,0.75)';
    ctx.beginPath(); ctx.ellipse(lily.x, lily.y, lily.r, lily.r * 0.7, lily.ph, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb7d5';
    ctx.beginPath(); ctx.arc(lily.x + 3, lily.y - 2, 4, 0, Math.PI * 2); ctx.fill();
  }
  for (const buoy of d.buoys) {
    const bob = Math.sin(time * 2 + buoy.ph) * 3;
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath(); ctx.arc(buoy.x, buoy.y + bob, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(buoy.x - 10, buoy.y + bob - 3, 20, 6);
  }
  for (const rock of d.rocks) {
    ctx.save(); ctx.translate(rock.x, rock.y); ctx.rotate(rock.rot);
    ctx.fillStyle = '#7d8590';
    ctx.beginPath();
    ctx.ellipse(0, 0, rock.r, rock.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#9aa5b1';
    ctx.beginPath(); ctx.ellipse(-rock.r * 0.25, -rock.r * 0.2, rock.r * 0.55, rock.r * 0.38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const palm of d.palms) {
    ctx.save(); ctx.translate(palm.x, palm.y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(7, 9, palm.r, palm.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = palm.lean + i * (Math.PI * 2 / 7);
      ctx.strokeStyle = i % 2 ? '#1e9e6a' : '#27c184';
      ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * palm.r * 0.7, Math.sin(a) * palm.r * 0.7,
        Math.cos(a) * palm.r * 1.25, Math.sin(a) * palm.r * 1.25 + 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const lamp of d.lanterns) {
    const glow = 0.75 + Math.sin(time * 4 + lamp.hue * 9) * 0.25;
    ctx.save(); ctx.globalAlpha = glow;
    ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 22;
    ctx.fillStyle = lamp.hue > 0.5 ? '#ffd166' : '#ff8fa3';
    ctx.beginPath(); ctx.ellipse(lamp.x, lamp.y, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // Lantern strings sagging over the start straight.
  for (const str of d.strings) {
    ctx.strokeStyle = 'rgba(20,16,30,0.8)'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(str.a.x, str.a.y);
    ctx.quadraticCurveTo((str.a.x + str.b.x) / 2, (str.a.y + str.b.y) / 2 + 34, str.b.x, str.b.y);
    ctx.stroke();
    for (let i = 1; i < 9; i++) {
      const t = i / 9, u = 1 - t;
      const x = u * u * str.a.x + 2 * u * t * ((str.a.x + str.b.x) / 2) + t * t * str.b.x;
      const y = u * u * str.a.y + 2 * u * t * ((str.a.y + str.b.y) / 2 + 34) + t * t * str.b.y;
      ctx.save();
      ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 16;
      ctx.fillStyle = ['#ffd166', '#ff8fa3', '#6ee7ff', '#b8f26d'][i % 4];
      ctx.beginPath(); ctx.ellipse(x, y + 10, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

export function drawWorld(ctx, state, cam, time) {
  drawWater(ctx, cam, time);
  drawDressing(ctx, state, time);
  // Sand shore, pale edge lines, then the dusk-purple tarmac ribbon.
  strokeRibbon(ctx, TRACK_WIDTH + 74, '#e8cf9f');
  strokeRibbon(ctx, TRACK_WIDTH + 30, '#f6ead2');
  strokeRibbon(ctx, TRACK_WIDTH + 12, '#e4572e');
  strokeRibbon(ctx, TRACK_WIDTH, '#4a3b63');
  strokeRibbon(ctx, TRACK_WIDTH - 26, '#55456f');
  drawShortcut(ctx);
  // Centre dashes following the racing line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,240,200,0.5)';
  ctx.lineWidth = 6;
  ctx.setLineDash([26, 34]);
  traceCentreline(ctx);
  ctx.stroke();
  ctx.restore();
  drawFinishLine(ctx);
  drawPadsAndBoxes(ctx, state, time);
  // Grandstand crowd dots behind the start straight.
  const stand = pointAt(START_IDX + 6, TRACK_WIDTH / 2 + 118);
  ctx.save();
  ctx.translate(stand.x, stand.y);
  ctx.rotate(sampleAtAngle());
  ctx.fillStyle = '#33254d';
  ctx.beginPath(); ctx.roundRect(-190, -44, 380, 88, 14); ctx.fill();
  const crowd = ['#ffd23f', '#ff8fa3', '#6ee7ff', '#7cfc9a', '#ffffff', '#ff9f1c'];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 26; c++) {
      ctx.fillStyle = crowd[(r * 7 + c * 3) % crowd.length];
      ctx.beginPath();
      ctx.arc(-172 + c * 13.8, -30 + r * 20 + Math.sin(time * 5 + c) * 2.2, 5.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  function sampleAtAngle() { return SAMPLES[START_IDX].angle; }
  void N;
}
