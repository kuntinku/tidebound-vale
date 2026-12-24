// Interface for Tidebound Vale: hearts and stamina, the quest tracker, a
// compass, the minimap with its golden route, the full parchment map, and
// the title / victory screens. All drawn on the same canvas as the world.

import { WORLD_W, WORLD_H, TERRAIN, terrainAt, LANDMARKS, BEACONS, ROADS } from './world.js';

export function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(18,26,40,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function heart(ctx, x, y, s, filled) {
  ctx.fillStyle = filled ? '#ff5a6e' : 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.25, y - s * 0.15, x - s * 0.55, y - s * 1.15, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 1.15, x + s * 1.25, y - s * 0.15, x, y + s * 0.9);
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.arc(x - s * 0.38, y - s * 0.42, s * 0.22, 0, 7); ctx.fill();
  }
}

export function drawHud(ctx, view, state) {
  const { player, quest, shardsGot, gold, dayPhase, objective } = state;
  // Hearts, stamina, purse.
  panel(ctx, 16, 14, 252, 74);
  for (let i = 0; i < player.maxHearts; i++) heart(ctx, 42 + i * 34, 42, 13, i < player.hearts);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(30, 62, 148, 11, 5); ctx.fill();
  ctx.fillStyle = player.stamina < 25 ? '#ff9f43' : '#7ee787';
  ctx.beginPath(); ctx.roundRect(30, 62, 148 * Math.max(0, player.stamina) / 100, 11, 5); ctx.fill();
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText(`◆ ${shardsGot}/30`, 196, 48);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`● ${gold}`, 196, 72);

  // Quest tracker.
  panel(ctx, 16, 98, 348, 98);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('✦ ' + quest.title.toUpperCase(), 32, 124);
  ctx.fillStyle = '#f2ecdc';
  ctx.font = '16px Georgia, serif';
  wrapText(ctx, quest.text, 32, 148, 318, 20);
  if (objective) {
    const d = Math.round(Math.hypot(objective.x - player.x, objective.y - player.y) / 10);
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(`➤ ${objective.name} · ${d} m`, 32, 188);
  }

  // Compass strip.
  const cx = view.w / 2;
  panel(ctx, cx - 190, 14, 380, 40, 20);
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 8; i++) {
    let rel = ((i * 45 - state.headingDeg) % 360 + 540) % 360 - 180;
    if (Math.abs(rel) > 95) continue;
    const x = cx + rel * 1.9;
    ctx.fillStyle = i === 0 ? '#ffd166' : '#cfd8e6';
    ctx.fillText(dirs[i], x, 41);
    ctx.fillRect(x - 1, 46, 2, 6);
  }
  // Objective diamond on the compass.
  if (objective) {
    const ang = Math.atan2(objective.x - player.x, -(objective.y - player.y)) * 180 / Math.PI;
    let rel = ((ang - state.headingDeg) % 360 + 540) % 360 - 180;
    rel = Math.max(-92, Math.min(92, rel));
    ctx.fillStyle = '#ffd166';
    ctx.save(); ctx.translate(cx + rel * 1.9, 34); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-5, -5, 10, 10); ctx.restore();
  }
  ctx.textAlign = 'left';

  // Clock: a little sun/moon dial.
  const sunA = dayPhase * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = 'rgba(18,26,40,0.78)';
  ctx.beginPath(); ctx.arc(view.w - 292, 44, 27, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.stroke();
  const isDay = Math.sin(sunA) < 0.25;
  ctx.fillStyle = isDay ? '#ffd166' : '#e8ecf6';
  ctx.beginPath(); ctx.arc(view.w - 292 + Math.cos(sunA) * 15, 44 + Math.sin(sunA) * 15, 7, 0, 7); ctx.fill();
  if (!isDay) {
    ctx.fillStyle = 'rgba(18,26,40,0.9)';
    ctx.beginPath(); ctx.arc(view.w - 288 + Math.cos(sunA) * 15, 41 + Math.sin(sunA) * 15, 6, 0, 7); ctx.fill();
  }

  drawMinimap(ctx, view, state);

  // Controls hint + contextual prompt.
  ctx.fillStyle = 'rgba(18,26,40,0.62)';
  ctx.beginPath(); ctx.roundRect(16, view.h - 42, 560, 30, 8); ctx.fill();
  ctx.fillStyle = '#d8e2f0';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('WASD move · Shift sprint · Space jump · F / click sword · E talk & ride · M map', 28, view.h - 22);
  if (state.prompt) {
    ctx.font = 'bold 18px Georgia, serif';
    const w = ctx.measureText(state.prompt).width + 44;
    panel(ctx, view.w / 2 - w / 2, view.h - 104, w, 42, 21);
    ctx.fillStyle = '#ffe9a3';
    ctx.textAlign = 'center';
    ctx.fillText(state.prompt, view.w / 2, view.h - 76);
    ctx.textAlign = 'left';
  }
  if (state.toast && state.toastT > 0) {
    ctx.globalAlpha = Math.min(1, state.toastT);
    ctx.font = 'bold 21px Georgia, serif';
    const w = ctx.measureText(state.toast).width + 56;
    panel(ctx, view.w / 2 - w / 2, 128, w, 48, 24);
    ctx.fillStyle = '#ffe9a3';
    ctx.textAlign = 'center';
    ctx.fillText(state.toast, view.w / 2, 159);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }
  if (state.dialogue) {
    panel(ctx, view.w / 2 - 360, view.h - 196, 720, 82, 14);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText(state.dialogue.name, view.w / 2 - 332, view.h - 166);
    ctx.fillStyle = '#f2ecdc';
    ctx.font = '17px Georgia, serif';
    wrapText(ctx, state.dialogue.line, view.w / 2 - 332, view.h - 140, 660, 22);
  }
}

export function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      ctx.fillText(line.trim(), x, yy); line = ''; yy += lineH;
    }
    line += word + ' ';
  }
  if (line.trim()) ctx.fillText(line.trim(), x, yy);
  return yy;
}

// A tiny painted map of the whole vale, cached once and reused by the
// minimap and the parchment map so the map always matches the world.
let mapCache = null;
export function paintedMap() {
  if (mapCache) return mapCache;
  const c = document.createElement('canvas');
  c.width = 340; c.height = 250;
  const g = c.getContext('2d');
  const colors = {
    [TERRAIN.DEEP]: '#1d4e79', [TERRAIN.WATER]: '#2e7fb8', [TERRAIN.SAND]: '#e6d29a',
    [TERRAIN.GRASS]: '#6db35c', [TERRAIN.MEADOW]: '#8fce6a', [TERRAIN.FOREST]: '#3f7d42',
    [TERRAIN.ROCK]: '#8d8fa3', [TERRAIN.SNOW]: '#eef3f8', [TERRAIN.ROAD]: '#d8bc8a',
    [TERRAIN.FIELD]: '#dfba55', [TERRAIN.PLAZA]: '#cbb59a',
  };
  for (let y = 0; y < 250; y += 2)
    for (let x = 0; x < 340; x += 2) {
      g.fillStyle = colors[terrainAt(x * 10 + 5, y * 10 + 5)];
      g.fillRect(x, y, 2, 2);
    }
  mapCache = c;
  return c;
}

function drawRoute(ctx, state, sx, sy, scale, scaleY = scale) {
  const { player, objective } = state;
  if (!objective) return;
  ctx.strokeStyle = 'rgba(255,209,102,0.95)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 5]);
  ctx.lineDashOffset = -state.time * 26;
  ctx.beginPath();
  ctx.moveTo(sx + player.x * scale, sy + player.y * scaleY);
  // Route via the nearest road junction feel: a gentle two-bend path.
  const mx = (player.x + objective.x) / 2, my = (player.y + objective.y) / 2;
  ctx.quadraticCurveTo(sx + mx * scale, sy + (my - 90) * scaleY, sx + objective.x * scale, sy + objective.y * scaleY);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawMinimap(ctx, view, state) {
  const w = 236, h = 174, x = view.w - w - 16, y = 14;
  panel(ctx, x - 6, y - 6, w + 12, h + 12, 14);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.clip();
  ctx.drawImage(paintedMap(), x, y, w, h);
  const scale = w / WORLD_W;
  drawRoute(ctx, state, x, y, scale);
  for (const lm of LANDMARKS) {
    ctx.fillStyle = 'rgba(20,28,42,0.85)';
    ctx.beginPath(); ctx.arc(x + lm.x * scale, y + lm.y * (h / WORLD_H), 3, 0, 7); ctx.fill();
  }
  for (const b of BEACONS) {
    const lit = state.litBeacons.has(b.id);
    ctx.fillStyle = lit ? `hsl(${b.hue},95%,65%)` : 'rgba(40,46,64,0.9)';
    ctx.beginPath(); ctx.arc(x + b.x * scale, y + b.y * (h / WORLD_H), lit ? 5 : 4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (state.objective) {
    const pulse = 6 + Math.sin(state.time * 5) * 2.4;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x + state.objective.x * scale, y + state.objective.y * (h / WORLD_H), pulse, 0, 7); ctx.stroke();
  }
  // The hero: a white arrow showing facing.
  const px = x + state.player.x * scale, py = y + state.player.y * (h / WORLD_H);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.headingRad);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#26303c'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#ffe9a3';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillStyle = 'rgba(18,26,40,0.72)'; ctx.fillRect(x + 4, y + 4, 128, 20); ctx.fillStyle = '#ffe9a3'; ctx.fillText('TIDEBOUND VALE', x + 10, y + 19);
}

export function drawBigMap(ctx, view, state) {
  ctx.fillStyle = 'rgba(10,16,28,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 940, h = 640, x = (view.w - w) / 2, y = (view.h - h) / 2;
  // Parchment.
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, '#f0dfb8'); g.addColorStop(0.55, '#e6d0a2'); g.addColorStop(1, '#d9bf8a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(138,98,56,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x + 14, y + 14, w - 28, h - 28, 12); ctx.stroke();
  ctx.fillStyle = '#5a3d24';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('✦  Tidebound Vale  ✦', view.w / 2, y + 56);
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('five beacons, one storm tide — press M to close', view.w / 2, y + 82);
  ctx.textAlign = 'left';
  const mx = x + 60, my = y + 104, mw = w - 120, mh = h - 150;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.clip();
  ctx.drawImage(paintedMap(), mx, my, mw, mh);
  const scale = mw / WORLD_W, scaleY = mh / WORLD_H;
  // Roads on the parchment.
  ctx.strokeStyle = 'rgba(122,86,54,0.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([rx, ry], i) => i ? ctx.lineTo(mx + rx * scale, my + ry * scaleY) : ctx.moveTo(mx + rx * scale, my + ry * scaleY));
    ctx.stroke();
  }
  drawRoute(ctx, state, mx, my, scale, scaleY);
  ctx.restore();
  // Landmark labels with icons.
  ctx.font = 'bold 16px Georgia, serif';
  for (const lm of LANDMARKS) {
    const lx = mx + lm.x * scale, ly = my + lm.y * scaleY;
    ctx.fillStyle = '#37415c';
    ctx.beginPath(); ctx.arc(lx, ly, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.textAlign = 'center';
    ctx.fillText(lm.icon, lx, ly + 6);
    ctx.fillStyle = '#4a3220';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(lm.name, lx, ly - 18);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'left';
  }
  for (const b of BEACONS) {
    const bx = mx + b.x * scale, by = my + b.y * scaleY;
    const lit = state.litBeacons.has(b.id);
    if (lit) {
      const grad = ctx.createRadialGradient(bx, by, 2, bx, by, 44);
      grad.addColorStop(0, `hsla(${b.hue},95%,65%,0.75)`); grad.addColorStop(1, 'hsla(0,0%,50%,0)');
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(bx, by, 44, 0, 7); ctx.fill();
    }
    ctx.fillStyle = lit ? `hsl(${b.hue},92%,55%)` : '#5a5e73';
    ctx.beginPath();
    ctx.moveTo(bx, by - 15); ctx.quadraticCurveTo(bx + 9, by - 2, bx + 6, by + 8);
    ctx.lineTo(bx - 6, by + 8); ctx.quadraticCurveTo(bx - 9, by - 2, bx, by - 15);
    ctx.fill();
    ctx.fillStyle = '#4a3220';
    ctx.font = 'bold 13.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText((lit ? '🔥 ' : '') + b.name, bx, by + 27);
    ctx.textAlign = 'left';
  }
  if (state.objective) {
    const ox = mx + state.objective.x * scale, oy = my + state.objective.y * scaleY;
    const pulse = 20 + Math.sin(state.time * 5) * 5;
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ox, oy, pulse, 0, 7); ctx.stroke();
    ctx.fillStyle = '#c0392b';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ YOU GO HERE ★', ox, oy + pulse + 42);
    ctx.textAlign = 'left';
  }
  const px = mx + state.player.x * scale, py = my + state.player.y * scaleY;
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.headingRad);
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(10, 11); ctx.lineTo(0, 5); ctx.lineTo(-10, 11); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#4a3220';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('▲ Wren (you)', px + 16, py + 5);
  // Compass rose.
  const rx = x + w - 86, ry = y + 150;
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(rx, ry, 40, 0, 7); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.fillStyle = i === 0 ? '#c0392b' : '#8a6238';
    ctx.beginPath();
    ctx.moveTo(rx + Math.cos(a - Math.PI / 2) * 38, ry + Math.sin(a - Math.PI / 2) * 38);
    ctx.lineTo(rx + Math.cos(a) * 10, ry + Math.sin(a) * 10);
    ctx.lineTo(rx + Math.cos(a + Math.PI / 2) * 10, ry + Math.sin(a + Math.PI / 2) * 10);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#5a3d24';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', rx, ry - 50);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, view, time) {
  const g = ctx.createLinearGradient(0, 0, 0, view.h);
  g.addColorStop(0, 'rgba(10,18,36,0.25)');
  g.addColorStop(0.55, 'rgba(10,18,36,0.05)');
  g.addColorStop(1, 'rgba(10,18,36,0.66)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('TIDEBOUND VALE', view.w / 2 + 4, 154);
  const titleGrad = ctx.createLinearGradient(0, 70, 0, 160);
  titleGrad.addColorStop(0, '#fff3d6'); titleGrad.addColorStop(0.6, '#ffd166'); titleGrad.addColorStop(1, '#e08a3c');
  ctx.fillStyle = titleGrad;
  ctx.fillText('TIDEBOUND VALE', view.w / 2, 150);
  ctx.fillStyle = '#f2ecdc';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Relight the five tide beacons before the storm tide swallows the vale.', view.w / 2, 196);
  const pulse = 1 + Math.sin(time * 3.2) * 0.03;
  ctx.save(); ctx.translate(view.w / 2, view.h - 168); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e04b3a';
  ctx.beginPath(); ctx.roundRect(-168, -34, 336, 68, 34); ctx.fill();
  ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff7e6';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('▶  BEGIN THE QUEST', 0, 11);
  ctx.restore();
  ctx.fillStyle = 'rgba(242,236,220,0.92)';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('WASD / arrows to roam · Shift sprint · Space jump · F or click for sword · E talk, ride & light · M map', view.w / 2, view.h - 96);
  ctx.fillText('Cross the vale on foot or by wind-cart · swim Mirror Lake · fight slimes & wolves · gather 30 tide shards', view.w / 2, view.h - 68);
  ctx.textAlign = 'left';
}

export function drawWin(ctx, view, state) {
  ctx.fillStyle = 'rgba(10,18,36,0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  panel(ctx, view.w / 2 - 330, 150, 660, 400, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('✦ THE VALE SHINES ✦', view.w / 2, 238);
  ctx.fillStyle = '#f2ecdc';
  ctx.font = '21px Georgia, serif';
  ctx.fillText('All five beacons burn bright. The storm tide turns away,', view.w / 2, 288);
  ctx.fillText('and Emberwick rings its bells for Wren of the Vale.', view.w / 2, 318);
  const mins = Math.floor(state.elapsed / 60), secs = Math.floor(state.elapsed % 60);
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillStyle = '#ffe9a3';
  ctx.fillText(`Time ${mins}:${String(secs).padStart(2, '0')}   ·   ◆ ${state.shardsGot}/30 shards   ·   ● ${state.gold} gold`, view.w / 2, 378);
  ctx.fillText(`Beacons lit ${state.litBeacons.size}/5   ·   Creatures bested ${state.kills}`, view.w / 2, 416);
  ctx.fillStyle = '#e04b3a';
  ctx.beginPath(); ctx.roundRect(view.w / 2 - 150, 452, 300, 60, 30); ctx.fill();
  ctx.strokeStyle = '#ffe9a3'; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.fillStyle = '#fff7e6';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillText('↻  ROAM AGAIN', view.w / 2, 491);
  ctx.textAlign = 'left';
}
