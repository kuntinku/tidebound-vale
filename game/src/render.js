// Rendering Tidebound Vale: a 2.5D oblique view. Terrain is painted tile by
// tile with soft colour variation, then everything standing on it (trees,
// houses, landmarks, creatures, the hero, the wind-cart) is drawn y-sorted
// with shadows, so the world reads as a place with depth and a horizon.

import { WORLD_W, WORLD_H, TILE, TERRAIN, terrainAt, noise, houses, trees, rocks, flowers, tufts, fences, BEACONS, LANDMARKS, ROADS } from './world.js';

const TERRAIN_COLORS = {
  [TERRAIN.DEEP]: '#1d4e79', [TERRAIN.WATER]: '#2e7fb8', [TERRAIN.SAND]: '#e6d29a',
  [TERRAIN.GRASS]: '#6db35c', [TERRAIN.MEADOW]: '#8fce6a', [TERRAIN.FOREST]: '#4e8f4a',
  [TERRAIN.ROCK]: '#8d8fa3', [TERRAIN.SNOW]: '#eef3f8', [TERRAIN.ROAD]: '#c9a876',
  [TERRAIN.FIELD]: '#dfba55', [TERRAIN.PLAZA]: '#cbb59a',
};

export function drawTerrain(ctx, cam, view, time) {
  const CELL = TILE / 2;
  const x0 = Math.max(0, Math.floor(cam.x / CELL) - 1), x1 = Math.min(WORLD_W / CELL, x0 + view.w / CELL + 3);
  const y0 = Math.max(0, Math.floor(cam.y / CELL) - 1), y1 = Math.min(WORLD_H / CELL, y0 + view.h / CELL + 3);
  for (let ty = y0; ty < y1; ty++) {
    for (let tx = x0; tx < x1; tx++) {
      const wx = tx * CELL + CELL / 2, wy = ty * CELL + CELL / 2;
      const t = terrainAt(wx, wy);
      ctx.fillStyle = TERRAIN_COLORS[t];
      const sx = tx * CELL - cam.x, sy = ty * CELL - cam.y;
      ctx.fillRect(sx - 1, sy - 1, CELL + 2, CELL + 2);
      const v = noise(wx, wy, 60);
      if (t === TERRAIN.WATER || t === TERRAIN.DEEP) {
        ctx.fillStyle = `rgba(255,255,255,${0.05 + 0.07 * Math.sin(time * 1.6 + wx * 0.02 + wy * 0.013)})`;
        ctx.fillRect(sx + 2 + v * 7, sy + 4 + v * 8, 8, 2);
      } else if (t === TERRAIN.GRASS || t === TERRAIN.MEADOW || t === TERRAIN.FOREST) {
        ctx.fillStyle = v > 0.5 ? 'rgba(255,255,220,0.07)' : 'rgba(20,60,20,0.08)';
        ctx.fillRect(sx + v * 10, sy + v * 9, 6, 4);
      } else if (t === TERRAIN.ROAD || t === TERRAIN.PLAZA) {
        ctx.fillStyle = 'rgba(90,64,32,0.16)';
        ctx.beginPath(); ctx.arc(sx + 4 + v * 9, sy + 4 + v * 9, 2.2, 0, 7); ctx.fill();
      } else if (t === TERRAIN.FIELD) {
        ctx.strokeStyle = 'rgba(150,105,20,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx + 3, sy + CELL - 2); ctx.lineTo(sx + 5, sy + 3);
        ctx.moveTo(sx + 10, sy + CELL - 2); ctx.lineTo(sx + 12, sy + 3);
        ctx.moveTo(sx + 15, sy + CELL - 2); ctx.lineTo(sx + 16, sy + 4); ctx.stroke();
      }
    }
  }
  // Route dots along the roads, so the way onward is always readable.
  ctx.fillStyle = 'rgba(255,246,220,0.5)';
  for (const road of ROADS) {
    for (let i = 0; i < road.length - 1; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      for (let d = 20; d < len; d += 64) {
        const x = ax + (bx - ax) * d / len - cam.x, y = ay + (by - ay) * d / len - cam.y;
        if (x > -10 && y > -10 && x < view.w + 10 && y < view.h + 10) {
          ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
        }
      }
    }
  }
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = 'rgba(18,32,24,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill();
}

export function drawTree(ctx, t, x, y, time) {
  shadow(ctx, x + 6, y + 4, 20 * t.s, 7 * t.s);
  ctx.fillStyle = '#6e4a2f';
  ctx.fillRect(x - 3.5 * t.s, y - 20 * t.s, 7 * t.s, 22 * t.s);
  const sway = Math.sin(time * 1.1 + t.x * 0.05) * 1.6;
  if (t.pine) {
    for (let i = 0; i < 3; i++) {
      const w = (30 - i * 7) * t.s, top = y - (34 + i * 20) * t.s;
      ctx.fillStyle = ['#2f6b46', '#35784e', '#3d8557'][i];
      ctx.beginPath();
      ctx.moveTo(x - w + sway * i * 0.4, top + 26 * t.s);
      ctx.lineTo(x + sway * (i + 1) * 0.4, top);
      ctx.lineTo(x + w + sway * i * 0.4, top + 26 * t.s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const greens = ['#3f9150', '#4da35c', '#5cb56a'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.arc(x + (i - 1) * 13 * t.s + sway, y - (38 + (i === 1 ? 12 : 0)) * t.s, (21 - i * 2) * t.s, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,200,0.20)';
    ctx.beginPath(); ctx.arc(x - 8 * t.s + sway, y - 52 * t.s, 10 * t.s, 0, 7); ctx.fill();
    if (t.hue > 0.82) { // apple trees
      ctx.fillStyle = '#e04b3a';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.4 + t.x) * 18 * t.s, y - (34 + (i % 3) * 10) * t.s, 3, 0, 7); ctx.fill(); }
    }
  }
}

export function drawHouse(ctx, h, x, y, time, night) {
  const w = h.w, hh = h.h;
  shadow(ctx, x + 8, y + hh / 2 + 6, w * 0.58, 13);
  ctx.fillStyle = '#f2e4c8'; ctx.fillRect(x - w / 2, y - hh / 2, w, hh);
  ctx.fillStyle = 'rgba(120,84,44,0.25)'; ctx.fillRect(x - w / 2, y + hh / 2 - 10, w, 10);
  ctx.fillStyle = '#8a6238';
  for (let i = 0; i < 4; i++) ctx.fillRect(x - w / 2 + 8 + i * (w - 16) / 3, y - hh / 2, 4, hh);
  // Roof with a ridge, shingle lines and a chimney with drifting smoke.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 12, y - hh / 2 + 4); ctx.lineTo(x, y - hh / 2 - 44);
  ctx.lineTo(x + w / 2 + 12, y - hh / 2 + 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x - (w / 2 + 12) * (1 - i / 4.6), y - hh / 2 + 4 - 44 * i / 4.6);
    ctx.lineTo(x + (w / 2 + 12) * (1 - i / 4.6), y - hh / 2 + 4 - 44 * i / 4.6);
    ctx.stroke();
  }
  ctx.fillStyle = '#9a8f85'; ctx.fillRect(x + w / 4, y - hh / 2 - 40, 13, 26);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.35 + i / 3 + h.seed * 0.1) % 1;
    ctx.beginPath(); ctx.arc(x + w / 4 + 7 + p * 16, y - hh / 2 - 46 - p * 34, 5 + p * 8, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#6e4a2f'; ctx.fillRect(x - 11, y + hh / 2 - 38, 22, 38);
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x + 6, y + hh / 2 - 19, 2.4, 0, 7); ctx.fill();
  for (const dx of [-w / 3.4, w / 3.4]) {
    ctx.fillStyle = night > 0.35 ? '#ffca6a' : '#9fc6d8';
    ctx.fillRect(x + dx - 9, y - 8, 18, 20);
    ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2.5; ctx.strokeRect(x + dx - 9, y - 8, 18, 20);
    ctx.beginPath(); ctx.moveTo(x + dx, y - 8); ctx.lineTo(x + dx, y + 12); ctx.stroke();
  }
}

export function drawWindmill(ctx, x, y, time) {
  shadow(ctx, x + 10, y + 8, 58, 15);
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.moveTo(x - 34, y + 46); ctx.lineTo(x - 20, y - 96); ctx.lineTo(x + 20, y - 96); ctx.lineTo(x + 34, y + 46); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b5523c';
  ctx.beginPath(); ctx.moveTo(x - 27, y - 94); ctx.lineTo(x, y - 132); ctx.lineTo(x + 27, y - 94); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6e4a2f'; ctx.fillRect(x - 11, y + 8, 22, 38);
  ctx.fillStyle = '#ffca6a'; ctx.fillRect(x - 8, y - 66, 16, 18);
  const hubY = y - 104, ang = time * 0.55;
  ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a = ang + i * Math.PI / 2;
    const ex = x + Math.cos(a) * 78, ey = hubY + Math.sin(a) * 78;
    ctx.beginPath(); ctx.moveTo(x, hubY); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = 'rgba(248,240,220,0.92)';
    const px = Math.cos(a + Math.PI / 2) * 17, py = Math.sin(a + Math.PI / 2) * 17;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 26, hubY + Math.sin(a) * 26);
    ctx.lineTo(ex, ey); ctx.lineTo(ex + px, ey + py);
    ctx.lineTo(x + Math.cos(a) * 26 + px, hubY + Math.sin(a) * 26 + py);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#5a3d24'; ctx.beginPath(); ctx.arc(x, hubY, 8, 0, 7); ctx.fill();
}

export function drawLighthouse(ctx, x, y, time, night, lit) {
  shadow(ctx, x + 10, y + 8, 50, 14);
  for (let i = 0; i < 5; i++) {
    const wBot = 40 - i * 3.4, wTop = 40 - (i + 1) * 3.4;
    ctx.fillStyle = i % 2 ? '#e04b3a' : '#f6efe2';
    ctx.beginPath();
    ctx.moveTo(x - wBot, y + 52 - i * 42); ctx.lineTo(x - wTop, y + 52 - (i + 1) * 42);
    ctx.lineTo(x + wTop, y + 52 - (i + 1) * 42); ctx.lineTo(x + wBot, y + 52 - i * 42);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#37415c'; ctx.fillRect(x - 24, y - 168, 48, 12);
  ctx.fillStyle = lit ? '#ffe9a3' : '#8fa3b8'; ctx.fillRect(x - 15, y - 196, 30, 28);
  ctx.fillStyle = '#37415c';
  ctx.beginPath(); ctx.moveTo(x - 20, y - 196); ctx.lineTo(x, y - 222); ctx.lineTo(x + 20, y - 196); ctx.closePath(); ctx.fill();
  if (lit) {
    const a = time * 0.7;
    const grad = ctx.createRadialGradient(x, y - 182, 4, x, y - 182, 320);
    grad.addColorStop(0, 'rgba(255,233,163,0.5)'); grad.addColorStop(1, 'rgba(255,233,163,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(x, y - 182);
    ctx.lineTo(x + Math.cos(a - 0.16) * 320, y - 182 + Math.sin(a - 0.16) * 320);
    ctx.lineTo(x + Math.cos(a + 0.16) * 320, y - 182 + Math.sin(a + 0.16) * 320);
    ctx.closePath(); ctx.fill();
  }
}

export function drawRuins(ctx, x, y) {
  shadow(ctx, x, y + 30, 120, 20);
  ctx.fillStyle = '#b9b4a4';
  const cols = [[-90, 10, 86], [-46, -6, 128], [0, 16, 64], [48, -12, 142], [92, 8, 96]];
  for (const [dx, dy, h] of cols) {
    ctx.fillRect(x + dx - 13, y + dy - h, 26, h);
    ctx.fillRect(x + dx - 18, y + dy - h - 10, 36, 12);
    ctx.fillStyle = 'rgba(90,110,70,0.55)';
    ctx.fillRect(x + dx - 13, y + dy - h * 0.45, 26, 9);
    ctx.fillStyle = '#b9b4a4';
  }
  ctx.fillRect(x - 108, y - 150, 150, 16);
  ctx.fillStyle = '#a8a290';
  ctx.beginPath(); ctx.ellipse(x - 30, y + 34, 34, 13, 0.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 66, y + 40, 26, 10, -0.3, 0, 7); ctx.fill();
}

export function drawBeacon(ctx, b, x, y, time, lit, isTarget) {
  shadow(ctx, x + 6, y + 6, 34, 10);
  ctx.fillStyle = '#7d7f92';
  ctx.beginPath(); ctx.moveTo(x - 24, y + 26); ctx.lineTo(x - 13, y - 58); ctx.lineTo(x + 13, y - 58); ctx.lineTo(x + 24, y + 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#9799ad'; ctx.fillRect(x - 19, y - 74, 38, 18);
  ctx.strokeStyle = 'rgba(40,44,66,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 18, y - 6); ctx.lineTo(x + 18, y - 6); ctx.moveTo(x - 15, y - 34); ctx.lineTo(x + 15, y - 34); ctx.stroke();
  const flame = lit ? 1 : 0.16;
  const flick = 1 + Math.sin(time * 9 + b.x) * 0.12;
  const grad = ctx.createRadialGradient(x, y - 92, 2, x, y - 92, lit ? 150 : 46);
  grad.addColorStop(0, `hsla(${b.hue},95%,72%,${0.85 * flame})`);
  grad.addColorStop(1, `hsla(${b.hue},95%,60%,0)`);
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(x, y - 92, lit ? 150 : 46, 0, 7); ctx.fill();
  ctx.fillStyle = `hsl(${b.hue},92%,${lit ? 68 : 42}%)`;
  ctx.beginPath();
  ctx.moveTo(x - 11 * flick, y - 74);
  ctx.quadraticCurveTo(x - 13, y - 104 * flick, x, y - 122 * flick);
  ctx.quadraticCurveTo(x + 13, y - 104 * flick, x + 11 * flick, y - 74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = `hsl(${b.hue},100%,88%)`;
  ctx.beginPath(); ctx.ellipse(x, y - 88, 5.5, 11 * flick, 0, 0, 7); ctx.fill();
  if (lit) {
    ctx.fillStyle = `hsla(${b.hue},95%,80%,0.8)`;
    for (let i = 0; i < 6; i++) {
      const p = (time * 0.5 + i / 6) % 1;
      ctx.beginPath(); ctx.arc(x + Math.sin(p * 9 + i) * 14, y - 100 - p * 90, 2.6 * (1 - p), 0, 7); ctx.fill();
    }
  }
  if (isTarget) {
    const bob = Math.sin(time * 3) * 5;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.moveTo(x, y - 148 + bob); ctx.lineTo(x - 11, y - 168 + bob); ctx.lineTo(x + 11, y - 168 + bob); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,0,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  }
}

export function drawHero(ctx, p, x, y, time) {
  const bob = p.moving ? Math.abs(Math.sin(p.walkCycle)) * 4 : Math.sin(time * 2) * 1.2;
  const lift = p.jumpZ || 0;
  shadow(ctx, x, y + 4, 17 - lift * 0.12, 6);
  const yy = y - bob - lift;
  const legSwing = p.moving ? Math.sin(p.walkCycle) * 9 : 0;
  ctx.strokeStyle = '#4a3a63'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 4, yy - 16); ctx.lineTo(x - 4 + legSwing * p.faceX, yy - 1); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4, yy - 16); ctx.lineTo(x + 4 - legSwing * p.faceX, yy - 1); ctx.stroke();
  // Cloak, tunic, belt, scarf.
  ctx.fillStyle = '#2e7d6b';
  ctx.beginPath();
  ctx.moveTo(x - 13, yy - 44); ctx.quadraticCurveTo(x - 19 - p.faceX * 6, yy - 12, x - 11, yy - 4);
  ctx.lineTo(x + 11, yy - 4); ctx.quadraticCurveTo(x + 18 - p.faceX * 6, yy - 14, x + 13, yy - 44);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0c75e'; ctx.fillRect(x - 12, yy - 26, 24, 5);
  ctx.fillStyle = '#e04b3a'; ctx.fillRect(x - 10, yy - 47, 20, 7);
  const armSwing = p.moving ? Math.sin(p.walkCycle) * 7 : 0;
  ctx.strokeStyle = '#2e7d6b'; ctx.lineWidth = 6.5;
  ctx.beginPath(); ctx.moveTo(x - 11, yy - 40); ctx.lineTo(x - 16, yy - 24 + armSwing); ctx.stroke();
  // Sword arm: swings in an arc while attacking.
  const atk = p.attackT > 0 ? (0.22 - p.attackT) / 0.22 : 0;
  const swordAng = p.attackT > 0 ? -2.2 + atk * 3.4 : 0.7;
  const hx = x + 14, hy = yy - 26 - armSwing * 0.4;
  ctx.beginPath(); ctx.moveTo(x + 11, yy - 40); ctx.lineTo(hx, hy); ctx.stroke();
  if (p.attackT > 0) {
    ctx.fillStyle = 'rgba(220,240,255,0.4)';
    ctx.beginPath(); ctx.moveTo(x, yy - 30);
    ctx.arc(x, yy - 30, 58, swordAng - 0.7, swordAng + 0.25); ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(hx, hy);
  ctx.lineTo(hx + Math.cos(swordAng) * 34, hy + Math.sin(swordAng) * 34); ctx.stroke();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(hx - Math.cos(swordAng) * 6, hy - Math.sin(swordAng) * 6); ctx.lineTo(hx, hy); ctx.stroke();
  // Head, hair, face.
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(x, yy - 56, 12.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a3a22';
  ctx.beginPath(); ctx.arc(x, yy - 60, 12.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(x - 13, yy - 62, 5, 16); ctx.fillRect(x + 8, yy - 62, 5, 16);
  ctx.fillStyle = '#26303c';
  ctx.beginPath(); ctx.arc(x - 4.5 + p.faceX * 2.5, yy - 55, 1.8, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4.5 + p.faceX * 2.5, yy - 55, 1.8, 0, 7); ctx.fill();
  if (p.hurtT > 0) { ctx.fillStyle = 'rgba(255,70,60,0.4)'; ctx.beginPath(); ctx.arc(x, yy - 34, 26, 0, 7); ctx.fill(); }
}

export function drawNpc(ctx, n, x, y, time) {
  const bob = Math.sin(time * 3 + n.x) * (n.moving ? 3 : 1);
  shadow(ctx, x, y + 4, 15, 5.5);
  ctx.fillStyle = n.color;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 42 - bob); ctx.lineTo(x + 12, y - 42 - bob);
  ctx.lineTo(x + 15, y - 2); ctx.lineTo(x - 15, y - 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x - 12, y - 30 - bob, 24, 4);
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(x, y - 54 - bob, 11.5, 0, 7); ctx.fill();
  ctx.fillStyle = n.name.includes('Elder') ? '#e8e8f0' : '#3a2c1e';
  ctx.beginPath(); ctx.arc(x, y - 58 - bob, 11.5, Math.PI, Math.PI * 2); ctx.fill();
  if (n.name.includes('Elder')) { ctx.fillRect(x - 5, y - 52 - bob, 10, 20); }
  ctx.fillStyle = '#26303c';
  ctx.beginPath(); ctx.arc(x - 4, y - 53 - bob, 1.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 4, y - 53 - bob, 1.7, 0, 7); ctx.fill();
}

export function drawSlime(ctx, s, x, y, time) {
  const squash = 1 + Math.sin(time * 7 + s.seed) * 0.16;
  shadow(ctx, x, y + 3, 20 * s.size, 6 * s.size);
  ctx.fillStyle = s.kind === 'wolf' ? '#6b7280' : `hsla(${s.hue},72%,52%,0.92)`;
  if (s.kind === 'wolf') {
    ctx.beginPath(); ctx.ellipse(x, y - 16, 24, 13, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s.faceX * 24, y - 24, 11, 0, 7); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + s.faceX * 18, y - 32); ctx.lineTo(x + s.faceX * 22, y - 44); ctx.lineTo(x + s.faceX * 27, y - 32);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#565d68'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - s.faceX * 22, y - 20); ctx.quadraticCurveTo(x - s.faceX * 38, y - 30, x - s.faceX * 40, y - 14); ctx.stroke();
    ctx.fillStyle = '#ffb020';
    ctx.beginPath(); ctx.arc(x + s.faceX * 28, y - 26, 2.6, 0, 7); ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(x, y - 13 * s.size * squash, 21 * s.size, 15 * s.size * squash, 0, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(x - 7 * s.size, y - 21 * s.size * squash, 7 * s.size, 4.5 * s.size, -0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#1e2a24';
    ctx.beginPath(); ctx.arc(x - 6.5 * s.size, y - 14 * s.size, 2.6, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 6.5 * s.size, y - 14 * s.size, 2.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1e2a24'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 9 * s.size, 5 * s.size, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  }
  if (s.hp < s.maxHp) {
    ctx.fillStyle = 'rgba(20,26,34,0.65)'; ctx.fillRect(x - 20, y - 44 * s.size, 40, 6);
    ctx.fillStyle = '#7ee787'; ctx.fillRect(x - 19, y - 43 * s.size, 38 * Math.max(0, s.hp / s.maxHp), 4);
  }
}

export function drawCart(ctx, cart, x, y, time) {
  shadow(ctx, x + 4, y + 8, 52, 14);
  const dir = cart.faceX >= 0 ? 1 : -1;
  const bounce = cart.speed > 8 ? Math.abs(Math.sin(time * 14)) * 2.4 : 0;
  const yy = y - bounce;
  for (const dx of [-30, 30]) {
    ctx.fillStyle = '#5a3d24'; ctx.beginPath(); ctx.arc(x + dx, yy + 2, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a876'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = cart.wheel + i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(x + dx - Math.cos(a) * 12, yy + 2 - Math.sin(a) * 12);
      ctx.lineTo(x + dx + Math.cos(a) * 12, yy + 2 + Math.sin(a) * 12);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#9a6a3c'; ctx.fillRect(x - 46, yy - 26, 92, 24);
  ctx.fillStyle = '#7d552e';
  for (let i = 0; i < 5; i++) ctx.fillRect(x - 46 + i * 19, yy - 26, 3, 24);
  ctx.fillStyle = '#b5523c'; ctx.fillRect(x - 46, yy - 32, 92, 8);
  // Sail on a mast: this cart is pushed by the vale wind.
  ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x - 6 * dir, yy - 28); ctx.lineTo(x - 6 * dir, yy - 118); ctx.stroke();
  const billow = 16 + Math.sin(time * 3.2) * 4 + Math.min(20, cart.speed * 0.05);
  ctx.fillStyle = '#f6efe2';
  ctx.beginPath();
  ctx.moveTo(x - 6 * dir, yy - 116);
  ctx.quadraticCurveTo(x - dir * (44 + billow), yy - 82, x - 6 * dir, yy - 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e04b3a';
  ctx.beginPath();
  ctx.moveTo(x - 6 * dir, yy - 116);
  ctx.quadraticCurveTo(x - dir * (30 + billow * 0.6), yy - 94, x - 6 * dir, yy - 74);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.moveTo(x - 6 * dir, yy - 118); ctx.lineTo(x + dir * 26, yy - 110); ctx.lineTo(x - 6 * dir, yy - 102); ctx.closePath(); ctx.fill();
}

export function drawChest(ctx, c, x, y, time) {
  shadow(ctx, x, y + 4, 24, 7);
  if (!c.opened) {
    const g = ctx.createRadialGradient(x, y - 16, 2, x, y - 16, 52);
    g.addColorStop(0, 'rgba(255,209,102,0.45)'); g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 16, 52, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#7d4f26'; ctx.fillRect(x - 22, y - 24, 44, 26);
  ctx.fillStyle = c.opened ? '#5f3c1c' : '#96622f';
  ctx.beginPath(); ctx.arc(x, y - 24, 22, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.fillRect(x - 4, y - 30, 8, 14);
  ctx.fillStyle = '#8a6238'; ctx.fillRect(x - 22, y - 14, 44, 4);
}

export function drawShard(ctx, s, x, y, time) {
  const bob = Math.sin(time * 2.6 + s.bob) * 4;
  const g = ctx.createRadialGradient(x, y - 14 + bob, 1, x, y - 14 + bob, 30);
  g.addColorStop(0, 'rgba(125,240,255,0.55)'); g.addColorStop(1, 'rgba(125,240,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 14 + bob, 30, 0, 7); ctx.fill();
  ctx.fillStyle = '#7df0ff';
  ctx.beginPath();
  ctx.moveTo(x, y - 30 + bob); ctx.lineTo(x + 8, y - 14 + bob); ctx.lineTo(x, y + 1 + bob); ctx.lineTo(x - 8, y - 14 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(x, y - 30 + bob); ctx.lineTo(x + 8, y - 14 + bob); ctx.lineTo(x, y - 14 + bob); ctx.closePath(); ctx.fill();
}

export function drawPropLayer(ctx, cam, view, time, night, litBeacons, targetBeacon) {
  const items = [];
  const inView = (x, y, m = 160) => x > cam.x - m && y > cam.y - m && x < cam.x + view.w + m && y < cam.y + view.h + m;
  for (const f of flowers) if (inView(f.x, f.y, 30)) items.push({ y: f.y - 9999, draw: () => {
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(f.x - cam.x, f.y - cam.y, 2.6, 0, 7); ctx.fill();
  }});
  for (const f of fences) if (inView(f.x, f.y)) items.push({ y: f.y, draw: () => {
    const x = f.x - cam.x, y = f.y - cam.y;
    ctx.fillStyle = '#8a6238'; ctx.fillRect(x - 3, y - 24, 6, 26);
    ctx.fillRect(x - 3, y - 20, 36, 4); ctx.fillRect(x - 3, y - 10, 36, 4);
  }});
  for (const t of trees) if (inView(t.x, t.y)) items.push({ y: t.y, draw: () => drawTree(ctx, t, t.x - cam.x, t.y - cam.y, time) });
  for (const r of rocks) if (inView(r.x, r.y)) items.push({ y: r.y, draw: () => {
    const x = r.x - cam.x, y = r.y - cam.y;
    shadow(ctx, x + 4, y + 3, 18 * r.s, 6 * r.s);
    ctx.fillStyle = '#9aa0ae';
    ctx.beginPath();
    ctx.moveTo(x - 17 * r.s, y + 4); ctx.lineTo(x - 9 * r.s, y - 15 * r.s);
    ctx.lineTo(x + 4 * r.s, y - 21 * r.s); ctx.lineTo(x + 17 * r.s, y - 6 * r.s);
    ctx.lineTo(x + 15 * r.s, y + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.moveTo(x - 9 * r.s, y - 15 * r.s); ctx.lineTo(x + 4 * r.s, y - 21 * r.s); ctx.lineTo(x + 8 * r.s, y - 8 * r.s); ctx.closePath(); ctx.fill();
  }});
  for (const h of houses) if (inView(h.x, h.y, 220)) items.push({ y: h.y + 30, draw: () => drawHouse(ctx, h, h.x - cam.x, h.y - cam.y, time, night) });
  if (inView(620, 1420, 260)) items.push({ y: 1470, draw: () => drawWindmill(ctx, 620 - cam.x, 1420 - cam.y, time) });
  if (inView(2980, 1620, 300)) items.push({ y: 1680, draw: () => drawLighthouse(ctx, 2980 - cam.x, 1620 - cam.y, time, night, litBeacons.has('b5')) });
  if (inView(2620, 620, 300)) items.push({ y: 680, draw: () => drawRuins(ctx, 2620 - cam.x, 620 - cam.y) });
  for (const b of BEACONS) if (inView(b.x, b.y, 260)) items.push({ y: b.y + 20, draw: () =>
    drawBeacon(ctx, b, b.x - cam.x, b.y - cam.y, time, litBeacons.has(b.id), targetBeacon === b.id) });
  // Village well, market stalls, lamp posts and the lake dock.
  if (inView(1500, 1780, 320)) {
    items.push({ y: 1806, draw: () => {
      const x = 1500 - cam.x, y = 1780 - cam.y;
      shadow(ctx, x, y + 8, 34, 9);
      ctx.fillStyle = '#9aa0ae'; ctx.beginPath(); ctx.ellipse(x, y, 30, 15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2e7fb8'; ctx.beginPath(); ctx.ellipse(x, y - 2, 22, 10, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x - 26, y); ctx.lineTo(x - 26, y - 52); ctx.moveTo(x + 26, y); ctx.lineTo(x + 26, y - 52); ctx.stroke();
      ctx.fillStyle = '#b5523c';
      ctx.beginPath(); ctx.moveTo(x - 36, y - 50); ctx.lineTo(x, y - 76); ctx.lineTo(x + 36, y - 50); ctx.closePath(); ctx.fill();
    }});
    const stalls = [[1380, 1720, '#e04b3a'], [1620, 1720, '#3e7d8c'], [1380, 1860, '#7a9e43']];
    for (const [sx, sy, col] of stalls) items.push({ y: sy + 24, draw: () => {
      const x = sx - cam.x, y = sy - cam.y;
      shadow(ctx, x, y + 10, 52, 11);
      ctx.fillStyle = '#9a6a3c'; ctx.fillRect(x - 44, y - 12, 88, 30);
      for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#f6efe2' : col; ctx.fillRect(x - 50 + i * 17, y - 52, 17, 26); }
      ctx.fillStyle = '#ffd166';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(x - 32 + i * 16, y - 16, 6, 0, 7); ctx.fill(); }
    }});
    for (const [lx, ly] of [[1420, 1700], [1580, 1700], [1420, 1880], [1580, 1880]]) items.push({ y: ly, draw: () => {
      const x = lx - cam.x, y = ly - cam.y;
      ctx.strokeStyle = '#37415c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 52); ctx.stroke();
      const g = ctx.createRadialGradient(x, y - 58, 1, x, y - 58, 44);
      g.addColorStop(0, `rgba(255,202,106,${0.35 + night * 0.55})`); g.addColorStop(1, 'rgba(255,202,106,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 58, 44, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffca6a'; ctx.beginPath(); ctx.arc(x, y - 58, 6.5, 0, 7); ctx.fill();
    }});
  }
  if (inView(2260, 1400, 260)) items.push({ y: 1420, draw: () => {
    const x = 2260 - cam.x, y = 1400 - cam.y;
    ctx.fillStyle = '#8a6238';
    for (let i = 0; i < 7; i++) ctx.fillRect(x + i * 26, y - 12, 24, 26);
    ctx.fillStyle = '#6e4a2f';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 8 + i * 52, y + 10, 7, 18);
    // A little moored boat.
    const bx = x + 196, by = y + 34 + Math.sin(time * 1.8) * 3;
    ctx.fillStyle = '#9a4a34';
    ctx.beginPath(); ctx.moveTo(bx - 40, by); ctx.lineTo(bx + 44, by); ctx.lineTo(bx + 28, by + 18); ctx.lineTo(bx - 26, by + 18); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e4a2f'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - 56); ctx.stroke();
    ctx.fillStyle = '#f6efe2';
    ctx.beginPath(); ctx.moveTo(bx, by - 54); ctx.lineTo(bx + 30, by - 8); ctx.lineTo(bx, by - 8); ctx.closePath(); ctx.fill();
  }});
  items.sort((a, b) => a.y - b.y);
  return items;
}

export function drawSkyTint(ctx, view, dayPhase, time) {
  // dayPhase 0..1: dawn, noon, dusk, night. Returns night amount 0..1.
  const sun = Math.sin(dayPhase * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5; // 1 at noon
  const night = Math.max(0, 1 - sun * 1.7);
  if (night > 0.02) {
    ctx.fillStyle = `rgba(16,24,58,${night * 0.42})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  const dusk = Math.max(0, 1 - Math.abs(sun - 0.32) * 4.2);
  if (dusk > 0.02) {
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, `rgba(255,140,66,${dusk * 0.16})`);
    g.addColorStop(1, `rgba(120,60,140,${dusk * 0.10})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  }
  // Drifting cloud shadows.
  ctx.fillStyle = 'rgba(30,46,66,0.10)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 431 + time * 14) % (view.w + 520)) - 260;
    const cy = (i * 197) % view.h;
    ctx.beginPath(); ctx.ellipse(cx, cy, 190, 52, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 90, cy + 18, 130, 40, 0, 0, 7); ctx.fill();
  }
  const vg = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,16,28,0.30)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, view.w, view.h);
  return night;
}

export { LANDMARKS };
