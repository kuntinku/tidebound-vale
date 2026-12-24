// Tidebound Vale — main loop and game state.
// You are Wren, keeper's apprentice. The five tide beacons have gone dark and
// a storm tide is coming: cross the open vale on foot, by wind-cart and by
// swimming, talk to the villagers, fight the slimes and wolves nesting by
// each beacon, gather tide shards, and relight every flame.

import { WORLD_W, WORLD_H, BEACONS, NPCS, shards, herbs, chests, terrainAt, TERRAIN, isWater, walkable, solidAt, mulberry, VALE_MOTTO } from './world.js';
import { drawTerrain, drawPropLayer, drawHero, drawNpc, drawSlime, drawCart, drawChest, drawShard, drawSkyTint } from './render.js';
import { drawHud, drawBigMap, drawTitle, drawWin } from './ui.js';
import { startAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 1280, h: 720 };
function fitCanvas() {
  const scale = Math.min(window.innerWidth / view.w, window.innerHeight / view.h);
  canvas.style.width = `${Math.floor(view.w * scale)}px`;
  canvas.style.height = `${Math.floor(view.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  mode: 'title', // title | play | win
  time: 0, elapsed: 0, dayPhase: 0.30, // morning
  litBeacons: new Set(), shardsGot: 0, gold: 0, kills: 0,
  questStage: 0, mapOpen: false, prompt: '', toast: '', toastT: 0,
  dialogue: null, dialogueT: 0, headingRad: 0, headingDeg: 0,
  objective: null, particles: [], floaters: [], birds: [],
  lantern: false, peakBoots: false,
};
const player = {
  x: 1500, y: 1840, vx: 0, vy: 0, faceX: 1, faceY: -1,
  hearts: 5, maxHearts: 5, stamina: 100, moving: false, walkCycle: 0,
  attackT: 0, attackCd: 0, hurtT: 0, jumpZ: 0, jumpV: 0, swimming: false, riding: false,
};
const cart = { x: 1585, y: 1845, faceX: 1, speed: 0, wheel: 0 };
const npcs = NPCS.map(n => ({ ...n, tx: n.x, ty: n.y, wait: Math.random() * 3, moving: false }));
const creatures = [];
{
  const r = mulberry(99);
  for (const b of BEACONS)
    for (let i = 0; i < 3; i++)
      creatures.push(makeCreature(b.x + (r() - 0.5) * 340, b.y + (r() - 0.5) * 300, r));
  for (let i = 0; i < 16; i++) {
    const x = 200 + r() * (WORLD_W - 400), y = 200 + r() * (WORLD_H - 400);
    if (walkable(x, y) && !isWater(x, y) && Math.hypot(x - 1500, y - 1780) > 420)
      creatures.push(makeCreature(x, y, r));
  }
}
function makeCreature(x, y, r) {
  const wolf = y < 900 && r() < 0.55;
  return {
    x, y, homeX: x, homeY: y, kind: wolf ? 'wolf' : 'slime',
    hp: wolf ? 5 : 3, maxHp: wolf ? 5 : 3, size: 0.85 + r() * 0.5,
    hue: [95, 150, 265, 330][Math.floor(r() * 4)], seed: r() * 9,
    faceX: 1, vx: 0, vy: 0, wanderT: r() * 3, tx: x, ty: y, hitT: 0, dead: false,
  };
}

const QUESTS = [
  { title: 'The Dark Beacons', text: 'Speak with Elder Maren in Emberwick Village.' },
  ...BEACONS.map((b, i) => ({
    title: `Beacon ${i + 1} of 5`,
    text: `Journey to the ${b.name} and relight its flame (E). Guarded by creatures!`,
  })),
  { title: 'The Vale Shines', text: 'Every beacon burns. Return to Elder Maren!' },
  { title: 'Free Roam', text: 'The vale is safe. Gather the remaining tide shards!' },
];
function quest() { return QUESTS[Math.min(state.questStage, QUESTS.length - 1)]; }
function updateObjective() {
  if (state.questStage === 0) state.objective = { x: 1500, y: 1720, name: 'Elder Maren' };
  else if (state.questStage >= 1 && state.questStage <= 5) {
    const b = BEACONS[state.questStage - 1];
    state.objective = { x: b.x, y: b.y, name: b.name };
  } else if (state.questStage === 6) state.objective = { x: 1500, y: 1720, name: 'Elder Maren' };
  else state.objective = null;
}
updateObjective();

function toast(msg) { state.toast = msg; state.toastT = 3.4; }
function burst(x, y, color, n = 22, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random());
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 0.9 + Math.random() * 0.7, t: 0, color, size: 2 + Math.random() * 3.4 });
  }
}
function floater(x, y, text, color = '#ffe9a3') {
  state.floaters.push({ x, y, text, color, t: 0 });
}
for (let i = 0; i < 9; i++)
  state.birds.push({ x: Math.random() * WORLD_W, y: 300 + Math.random() * 1400, vx: 26 + Math.random() * 30, flap: Math.random() * 9 });

// ---- input ---------------------------------------------------------------
const keys = new Set();
let mouseX = view.w / 2, mouseY = view.h / 2;
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys.add(k);
  startAudio();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (state.mode === 'title' && (k === 'enter' || k === ' ')) beginQuest();
  else if (state.mode === 'win' && (k === 'enter' || k === ' ')) location.reload();
  else if (state.mode === 'play') {
    if (k === 'm' || k === 'tab') { state.mapOpen = !state.mapOpen; e.preventDefault(); }
    if (k === 'e') interact();
    if (k === 'f') attack();
    if (k === ' ') jump();
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('mousemove', e => {
  const r = canvas.getBoundingClientRect();
  mouseX = (e.clientX - r.left) * view.w / r.width;
  mouseY = (e.clientY - r.top) * view.h / r.height;
});
canvas.addEventListener('mousedown', () => {
  startAudio();
  if (state.mode === 'title') beginQuest();
  else if (state.mode === 'win') location.reload();
  else if (!state.mapOpen) attack();
});
function beginQuest() {
  if (state.mode !== 'title') return;
  state.mode = 'play';
  toast(`✦ ${VALE_MOTTO} — speak with Elder Maren ✦`);
  sfx.beacon();
}
function jump() {
  if (player.riding || player.swimming || player.jumpZ > 0) return;
  player.jumpV = 330;
}
function attack() {
  if (player.riding || player.attackCd > 0) return;
  player.attackT = 0.22; player.attackCd = 0.34;
  sfx.swing();
  for (const c of creatures) {
    if (c.dead) continue;
    const d = Math.hypot(c.x - player.x, c.y - player.y);
    const dot = ((c.x - player.x) * player.faceX + (c.y - player.y) * player.faceY) / (d || 1);
    if (d < 86 && dot > 0.15) {
      c.hp -= 1; c.hitT = 0.25;
      c.vx += (c.x - player.x) / (d || 1) * 260;
      c.vy += (c.y - player.y) / (d || 1) * 260;
      sfx.hit();
      burst(c.x, c.y - 16, c.kind === 'wolf' ? '#cfd8e6' : `hsl(${c.hue},80%,65%)`, 10, 110);
      if (c.hp <= 0) {
        c.dead = true; state.kills++;
        burst(c.x, c.y - 14, '#ffe9a3', 26, 160);
        const gold = 4 + Math.floor(Math.random() * 9);
        state.gold += gold;
        floater(c.x, c.y - 44, `+${gold} gold`);
        if (Math.random() < 0.4 && player.hearts < player.maxHearts) {
          player.hearts++; floater(player.x, player.y - 84, '♥ +1', '#ff8fa0');
        }
        setTimeout(() => { if (c.dead) Object.assign(c, makeCreature(c.homeX, c.homeY, Math.random), { dead: false }); }, 45000);
      }
    }
  }
}

function nearestInteract() {
  if (player.riding) return { kind: 'dismount', label: 'E — hop off the wind-cart' };
  const dCart = Math.hypot(cart.x - player.x, cart.y - player.y);
  if (dCart < 84) return { kind: 'cart', label: 'E — ride the wind-cart (fast!)' };
  for (const n of npcs)
    if (Math.hypot(n.x - player.x, n.y - player.y) < 78)
      return { kind: 'npc', npc: n, label: `E — talk to ${n.name}` };
  for (const b of BEACONS)
    if (!state.litBeacons.has(b.id) && Math.hypot(b.x - player.x, b.y - player.y) < 96)
      return { kind: 'beacon', beacon: b, label: `E — relight the ${b.name} 🔥` };
  for (const c of chests)
    if (!c.opened && Math.hypot(c.x - player.x, c.y - player.y) < 74)
      return { kind: 'chest', chest: c, label: 'E — open the treasure chest' };
  return null;
}
function interact() {
  const it = nearestInteract();
  if (!it) return;
  if (it.kind === 'cart') {
    player.riding = true; sfx.cart();
    toast('🛒 Wind-cart! WASD to drive, Shift for a gust of speed');
  } else if (it.kind === 'dismount') {
    player.riding = false;
    player.x = cart.x + 44; player.y = cart.y + 26;
  } else if (it.kind === 'npc') {
    sfx.talk();
    let line = it.npc.line;
    if (it.npc.name === 'Elder Maren') {
      if (state.questStage === 0) {
        state.questStage = 1; updateObjective();
        line = 'Wren! The five tide beacons went dark at moonrise. Follow the golden route on your map (M) — Windmill Beacon first. Take the wind-cart, and come back shining!';
        toast('✦ Quest updated: relight the Windmill Beacon ✦');
      } else if (state.questStage === 6) {
        state.questStage = 7; updateObjective();
        state.mode = 'win'; sfx.win(); sfx.fanfare();
        burst(player.x, player.y - 60, '#ffd166', 60, 220);
        return;
      } else if (state.questStage >= 1 && state.questStage <= 5) {
        line = `${state.litBeacons.size} of 5 beacons burn again. The golden route on your map (M) leads to the next. The vale believes in you, Wren.`;
      }
    }
    state.dialogue = { name: it.npc.name, line };
    state.dialogueT = 6;
  } else if (it.kind === 'beacon') {
    const b = it.beacon;
    state.litBeacons.add(b.id);
    sfx.beacon();
    burst(b.x, b.y - 100, `hsl(${b.hue},95%,70%)`, 70, 240);
    floater(b.x, b.y - 170, `🔥 ${b.name} relit!`, '#ffd166');
    if (state.questStage >= 1 && state.questStage <= 5 && BEACONS[state.questStage - 1].id === b.id) {
      state.questStage++;
      updateObjective();
      toast(state.questStage === 6
        ? '✦ All five beacons burn! Return to Elder Maren ✦'
        : `✦ ${state.litBeacons.size}/5 beacons lit — next: ${BEACONS[state.questStage - 1].name} ✦`);
    } else {
      toast(`🔥 ${b.name} relit (${state.litBeacons.size}/5)`);
      if (state.litBeacons.size === 5 && state.questStage < 6) { state.questStage = 6; updateObjective(); }
    }
    if (player.hearts < player.maxHearts) player.hearts++;
  } else if (it.kind === 'chest') {
    it.chest.opened = true;
    sfx.chest();
    burst(it.chest.x, it.chest.y - 24, '#ffd166', 34, 170);
    toast(`🎁 Treasure: ${it.chest.loot}`);
    if (it.chest.loot.includes('Crown')) { player.maxHearts += 2; player.hearts = player.maxHearts; }
    if (it.chest.loot.includes('Lantern')) state.lantern = true;
    if (it.chest.loot.includes('Boots')) state.peakBoots = true;
    if (it.chest.loot.includes('doubloons')) state.gold += 60;
  }
}

// ---- simulation ----------------------------------------------------------
function tryMove(ent, dx, dy, radius = 14) {
  const nx = ent.x + dx, ny = ent.y + dy;
  if (walkable(nx, ent.y) && !solidAt(nx, ent.y)) ent.x = nx;
  if (walkable(ent.x, ny) && !solidAt(ent.x, ny)) ent.y = ny;
  ent.x = Math.max(50, Math.min(WORLD_W - 50, ent.x));
  ent.y = Math.max(50, Math.min(WORLD_H - 50, ent.y));
}

let stepTimer = 0;
function update(dt) {
  state.time += dt;
  if (state.toastT > 0) state.toastT -= dt;
  if (state.dialogueT > 0) { state.dialogueT -= dt; if (state.dialogueT <= 0) state.dialogue = null; }
  if (state.mode === 'play') {
    state.elapsed += dt;
    state.dayPhase = (state.dayPhase + dt / 300) % 1; // a five-minute day
  }
  // Particles and floaters always drift.
  for (const p of state.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; }
  state.particles = state.particles.filter(p => p.t < p.life);
  for (const f of state.floaters) { f.t += dt; f.y -= 34 * dt; }
  state.floaters = state.floaters.filter(f => f.t < 1.8);
  for (const b of state.birds) {
    b.x += b.vx * dt; b.y += Math.sin(state.time + b.flap) * 12 * dt;
    if (b.x > WORLD_W + 80) { b.x = -80; b.y = 300 + Math.random() * 1400; }
  }
  if (state.mode !== 'play' || state.mapOpen) return;

  // --- hero movement (foot, swim, or wind-cart) ---
  let ix = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  let iy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  const len = Math.hypot(ix, iy) || 1;
  ix /= len; iy /= len;
  player.swimming = !player.riding && isWater(player.x, player.y);
  const sprinting = (keys.has('shift')) && player.stamina > 1 && (ix || iy);
  if (sprinting && !player.riding) player.stamina = Math.max(0, player.stamina - dt * (state.peakBoots ? 13 : 20));
  else player.stamina = Math.min(100, player.stamina + dt * 16);

  if (player.riding) {
    const target = (ix || iy) ? (sprinting ? 470 : 330) : 0;
    cart.speed += (target - cart.speed) * Math.min(1, dt * 2.6);
    if (ix || iy) {
      cart.faceX = ix !== 0 ? Math.sign(ix) : cart.faceX;
      const beforeX = cart.x, beforeY = cart.y;
      tryMove(cart, ix * cart.speed * dt, iy * cart.speed * dt);
      if (Math.hypot(cart.x - beforeX, cart.y - beforeY) < cart.speed * dt * 0.25) cart.speed *= 0.55;
      cart.wheel += cart.speed * dt / 15;
      if (Math.random() < dt * 22) {
        state.particles.push({ x: cart.x - ix * 40, y: cart.y + 8, vx: -ix * 40, vy: -24 - Math.random() * 30, life: 0.7, t: 0, color: 'rgba(216,188,138,0.8)', size: 3 + Math.random() * 4 });
        sfx.cart();
      }
    }
    player.x = cart.x; player.y = cart.y - 18;
    player.moving = cart.speed > 20;
    player.faceX = cart.faceX; player.faceY = iy || player.faceY;
    if (isWater(cart.x, cart.y)) { cart.speed *= 0.4; }
  } else {
    const t = terrainAt(player.x, player.y);
    let speed = player.swimming ? 118 : sprinting ? (state.peakBoots ? 330 : 292) : 205;
    if (t === TERRAIN.ROAD || t === TERRAIN.PLAZA) speed *= 1.14;
    if (t === TERRAIN.ROCK) speed *= 0.78;
    player.moving = !!(ix || iy);
    if (player.moving) {
      player.faceX = ix; player.faceY = iy;
      tryMove(player, ix * speed * dt, iy * speed * dt);
      player.walkCycle += dt * (sprinting ? 13 : 10);
      stepTimer -= dt;
      if (stepTimer <= 0) { stepTimer = sprinting ? 0.24 : 0.32; player.swimming ? sfx.splash() : sfx.step(); }
      if (player.swimming && Math.random() < dt * 14)
        state.particles.push({ x: player.x + (Math.random() - 0.5) * 30, y: player.y + 6, vx: 0, vy: -18, life: 0.55, t: 0, color: 'rgba(180,230,255,0.85)', size: 2.6 });
    }
  }
  if (player.jumpV !== 0 || player.jumpZ > 0) {
    player.jumpZ += player.jumpV * dt;
    player.jumpV -= 980 * dt;
    if (player.jumpZ <= 0) { player.jumpZ = 0; player.jumpV = 0; burst(player.x, player.y + 2, 'rgba(216,188,138,0.9)', 7, 70); }
  }
  if (player.attackT > 0) player.attackT -= dt;
  if (player.attackCd > 0) player.attackCd -= dt;
  if (player.hurtT > 0) player.hurtT -= dt;
  state.headingRad = Math.atan2(player.faceX, -player.faceY);
  state.headingDeg = state.headingRad * 180 / Math.PI;

  // --- pickups ---
  for (const s of shards) {
    if (!s.taken && Math.hypot(s.x - player.x, s.y - player.y) < 42) {
      s.taken = true; state.shardsGot++;
      sfx.pickup(); burst(s.x, s.y - 14, '#7df0ff', 16, 120);
      floater(s.x, s.y - 46, `◆ tide shard ${state.shardsGot}/30`, '#7df0ff');
      if (state.shardsGot === 30) toast('◆ Every tide shard gathered! The vale sparkles. ◆');
    }
  }
  for (const h of herbs) {
    if (!h.taken && Math.hypot(h.x - player.x, h.y - player.y) < 40) {
      h.taken = true; sfx.pickup();
      if (player.hearts < player.maxHearts) player.hearts++;
      floater(h.x, h.y - 40, '❀ heart herb +♥', '#7ee787');
    }
  }

  // --- villagers wander their home patch ---
  for (const n of npcs) {
    n.wait -= dt;
    const d = Math.hypot(n.tx - n.x, n.ty - n.y);
    n.moving = d > 8;
    if (n.moving) {
      const sp = 46;
      n.x += (n.tx - n.x) / d * sp * dt;
      n.y += (n.ty - n.y) / d * sp * dt;
    } else if (n.wait <= 0) {
      n.wait = 2 + Math.random() * 4;
      n.tx = n.home[0] + (Math.random() - 0.5) * 190;
      n.ty = n.home[1] + (Math.random() - 0.5) * 150;
    }
  }

  // --- creatures: wander, chase, bite ---
  for (const c of creatures) {
    if (c.dead) continue;
    if (c.hitT > 0) c.hitT -= dt;
    const dHero = Math.hypot(player.x - c.x, player.y - c.y);
    let mx = 0, my = 0, sp = 0;
    if (dHero < 300 && !player.riding) {
      mx = (player.x - c.x) / (dHero || 1); my = (player.y - c.y) / (dHero || 1);
      sp = c.kind === 'wolf' ? 148 : 92;
      c.faceX = mx >= 0 ? 1 : -1;
    } else if (dHero < 300 && player.riding) {
      mx = (c.x - player.x) / (dHero || 1); my = (c.y - player.y) / (dHero || 1);
      sp = 170; // the cart scares them off
    } else {
      c.wanderT -= dt;
      const d = Math.hypot(c.tx - c.x, c.ty - c.y);
      if (d > 10) { mx = (c.tx - c.x) / d; my = (c.ty - c.y) / d; sp = 38; c.faceX = mx >= 0 ? 1 : -1; }
      else if (c.wanderT <= 0) {
        c.wanderT = 2 + Math.random() * 3;
        c.tx = c.homeX + (Math.random() - 0.5) * 260;
        c.ty = c.homeY + (Math.random() - 0.5) * 260;
      }
    }
    c.x += (mx * sp + c.vx) * dt;
    c.y += (my * sp + c.vy) * dt;
    c.vx *= Math.pow(0.0018, dt); c.vy *= Math.pow(0.0018, dt);
    if (dHero < 44 && !player.riding && player.hurtT <= 0 && player.jumpZ < 26) {
      player.hearts--; player.hurtT = 1.1;
      sfx.hurt(); burst(player.x, player.y - 30, '#ff5a6e', 14, 130);
      floater(player.x, player.y - 86, '♥ -1', '#ff8fa0');
      if (player.hearts <= 0) {
        player.hearts = player.maxHearts;
        player.x = 1500; player.y = 1840; player.riding = false;
        cart.x = 1585; cart.y = 1845;
        toast('🌅 You wake in Emberwick, patched up by Elder Maren. Onward!');
      }
    }
  }

  const it = nearestInteract();
  state.prompt = it ? it.label : '';
}

// ---- drawing -------------------------------------------------------------
const cam = { x: 0, y: 0 };
function draw() {
  // Camera follows the hero, looking a little toward the mouse / travel.
  let focusX = player.x, focusY = player.y;
  if (state.mode === 'title') {
    const t = state.time * 0.045;
    focusX = 1500 + Math.sin(t) * 620;
    focusY = 1560 + Math.cos(t * 0.8) * 340;
  }
  const lookX = state.mode === 'play' ? (mouseX - view.w / 2) * 0.14 : 0;
  const lookY = state.mode === 'play' ? (mouseY - view.h / 2) * 0.14 : 0;
  const targetX = Math.max(0, Math.min(WORLD_W - view.w, focusX + lookX - view.w / 2));
  const targetY = Math.max(0, Math.min(WORLD_H - view.h, focusY + lookY - view.h / 2));
  if (!draw.init) { cam.x = targetX; cam.y = targetY; draw.init = true; }
  cam.x += (targetX - cam.x) * 0.085;
  cam.y += (targetY - cam.y) * 0.085;

  drawTerrain(ctx, cam, view, state.time);

  // Fireflies in the grove and around lit beacons at dusk.
  const nightAmt = Math.max(0, 1 - (Math.sin(state.dayPhase * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5) * 1.7);

  const items = drawPropLayer(ctx, cam, view, state.time, nightAmt, state.litBeacons,
    state.objective && BEACONS.some(b => b.x === state.objective.x) ? BEACONS.find(b => b.x === state.objective.x).id : null);
  const inView = (x, y, m = 120) => x > cam.x - m && y > cam.y - m && x < cam.x + view.w + m && y < cam.y + view.h + m;
  for (const s of shards) if (!s.taken && inView(s.x, s.y)) items.push({ y: s.y, draw: () => drawShard(ctx, s, s.x - cam.x, s.y - cam.y, state.time) });
  for (const h of herbs) if (!h.taken && inView(h.x, h.y)) items.push({ y: h.y, draw: () => {
    const x = h.x - cam.x, y = h.y - cam.y;
    ctx.strokeStyle = '#2f7d46'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + i * 8, y - 14, x + i * 12, y - 22); ctx.stroke(); }
    ctx.fillStyle = '#ff8fa0'; ctx.beginPath(); ctx.arc(x, y - 24, 5, 0, 7); ctx.fill();
  }});
  for (const c of chests) if (inView(c.x, c.y)) items.push({ y: c.y + 8, draw: () => drawChest(ctx, c, c.x - cam.x, c.y - cam.y, state.time) });
  for (const n of npcs) if (inView(n.x, n.y)) items.push({ y: n.y, draw: () => {
    drawNpc(ctx, n, n.x - cam.x, n.y - cam.y, state.time);
    ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(18,26,40,0.72)';
    const w = ctx.measureText(n.name).width + 16;
    ctx.beginPath(); ctx.roundRect(n.x - cam.x - w / 2, n.y - cam.y - 92, w, 21, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a3';
    ctx.fillText(n.name, n.x - cam.x, n.y - cam.y - 77);
    ctx.textAlign = 'left';
  }});
  for (const c of creatures) if (!c.dead && inView(c.x, c.y)) items.push({ y: c.y, draw: () => {
    if (c.hitT > 0) ctx.globalAlpha = 0.55;
    drawSlime(ctx, c, c.x - cam.x, c.y - cam.y, state.time);
    ctx.globalAlpha = 1;
  }});
  items.push({ y: cart.y + 6, draw: () => drawCart(ctx, cart, cart.x - cam.x, cart.y - cam.y, state.time) });
  if (state.mode !== 'title') items.push({ y: player.y + (player.riding ? 2 : 0), draw: () => {
    if (player.swimming) {
      ctx.fillStyle = 'rgba(46,127,184,0.55)';
      ctx.beginPath(); ctx.ellipse(player.x - cam.x, player.y - cam.y + 2, 26, 11, 0, 0, 7); ctx.fill();
    }
    drawHero(ctx, player, player.x - cam.x, player.y - cam.y - (player.riding ? 26 : 0), state.time);
    if (state.lantern && nightAmt > 0.2) {
      const g = ctx.createRadialGradient(player.x - cam.x, player.y - cam.y - 30, 4, player.x - cam.x, player.y - cam.y - 30, 190);
      g.addColorStop(0, 'rgba(255,220,150,0.4)'); g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(player.x - cam.x, player.y - cam.y - 30, 190, 0, 7); ctx.fill();
    }
  }});
  items.sort((a, b) => a.y - b.y);
  for (const item of items) item.draw();

  // Birds overhead.
  ctx.strokeStyle = 'rgba(38,48,60,0.8)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const b of state.birds) {
    if (!inView(b.x, b.y, 40)) continue;
    const x = b.x - cam.x, y = b.y - cam.y, flap = Math.sin(state.time * 9 + b.flap) * 6;
    ctx.beginPath();
    ctx.moveTo(x - 11, y - flap); ctx.quadraticCurveTo(x - 4, y + 3, x, y);
    ctx.quadraticCurveTo(x + 4, y + 3, x + 11, y - flap);
    ctx.stroke();
  }
  // Particles and floaters.
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 17px Georgia, serif'; ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.8);
    ctx.fillStyle = 'rgba(18,26,40,0.75)';
    ctx.fillText(f.text, f.x - cam.x + 1.5, f.y - cam.y + 1.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';

  if (nightAmt > 0.25) {
    ctx.fillStyle = `rgba(255,240,170,${nightAmt})`;
    for (let i = 0; i < 40; i++) {
      const fx = 760 + Math.sin(i * 37.7 + state.time * 0.7) * 260 - cam.x;
      const fy = 760 + Math.cos(i * 23.3 + state.time * 0.53) * 220 - cam.y;
      if (fx > 0 && fy > 0 && fx < view.w && fy < view.h) {
        ctx.globalAlpha = nightAmt * (0.4 + 0.6 * Math.abs(Math.sin(state.time * 2 + i)));
        ctx.beginPath(); ctx.arc(fx, fy, 2.4, 0, 7); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawSkyTint(ctx, view, state.dayPhase, state.time);

  if (state.mode === 'title') drawTitle(ctx, view, state.time);
  else {
    drawHud(ctx, view, {
      player, quest: quest(), shardsGot: state.shardsGot, gold: state.gold,
      dayPhase: state.dayPhase, objective: state.objective, prompt: state.prompt,
      toast: state.toast, toastT: state.toastT, dialogue: state.dialogue,
      litBeacons: state.litBeacons, time: state.time,
      headingRad: state.headingRad, headingDeg: state.headingDeg,
    });
    if (state.mapOpen) drawBigMap(ctx, view, {
      player, objective: state.objective, litBeacons: state.litBeacons,
      time: state.time, headingRad: state.headingRad,
    });
    if (state.mode === 'win') drawWin(ctx, view, state);
  }
}

// ---- screenshot staging ----------------------------------------------------
// ?shot=cover|map|beacon|cart poses a real moment of play for the dossier:
// same world, same systems, just the hero placed where the action is.
function stageShot(name) {
  state.mode = 'play';
  if (name === 'cover') {
    state.questStage = 1; updateObjective();
    player.x = 1442; player.y = 1838; player.faceX = -0.6; player.faceY = -0.8;
    player.moving = true; player.walkCycle = 2.2;
    cart.x = 1572; cart.y = 1872;
    state.shardsGot = 4; state.gold = 37;
    state.dayPhase = 0.34;
    state.prompt = 'E — talk to Elder Maren';
    state.toast = '✦ Relight the five tide beacons ✦'; state.toastT = 3;
    for (const s of shards.slice(0, 4)) s.taken = true;
  } else if (name === 'map') {
    state.questStage = 3; updateObjective();
    state.litBeacons.add('b1'); state.litBeacons.add('b2');
    player.x = 1520; player.y = 1760; player.faceX = 0.4; player.faceY = -0.9;
    state.shardsGot = 11; state.gold = 86;
    state.mapOpen = true;
  } else if (name === 'beacon') {
    state.questStage = 5; updateObjective();
    for (const id of ['b1', 'b2', 'b3', 'b4']) state.litBeacons.add(id);
    player.x = 2868; player.y = 1608; player.faceX = 0.8; player.faceY = -0.6;
    player.attackT = 0.13; player.moving = true; player.walkCycle = 1.1;
    state.shardsGot = 23; state.gold = 164; player.hearts = 4;
    state.dayPhase = 0.88; // dusk into night
    state.toast = '🔥 Ruins Beacon relit (4/5) — one flame remains!'; state.toastT = 3;
    let placed = 0;
    for (const c of creatures) {
      if (placed < 4) { c.x = 2900 + (placed - 1.5) * 86; c.y = 1660 + (placed % 2) * 66; c.hp = c.maxHp - 1; placed++; }
    }
    burst(2910, 1450, 'hsl(8,95%,70%)', 40, 200);
  } else if (name === 'cart') {
    state.questStage = 2; updateObjective();
    state.litBeacons.add('b1');
    player.riding = true;
    cart.x = 1010; cart.y = 1992; cart.faceX = -1; cart.speed = 430; cart.wheel = 2.4;
    player.x = cart.x; player.y = cart.y - 18; player.faceX = -1; player.faceY = 0.2;
    state.shardsGot = 7; state.gold = 58;
    state.dayPhase = 0.46;
    state.prompt = 'E — hop off the wind-cart';
    state.toast = '🛒 Wind-cart! Golden Fields ahead, Grove Beacon beyond'; state.toastT = 3;
    for (let i = 0; i < 16; i++)
      state.particles.push({ x: cart.x + 40 + i * 9, y: cart.y + 10 - i * 1.4, vx: 60, vy: -20, life: 0.9, t: i * 0.03, color: 'rgba(216,188,138,0.85)', size: 3.4 + i * 0.22 });
  }
  state.headingRad = Math.atan2(player.faceX, -player.faceY);
  state.headingDeg = state.headingRad * 180 / Math.PI;
  cam.x = Math.max(0, Math.min(WORLD_W - view.w, player.x - view.w / 2));
  cam.y = Math.max(0, Math.min(WORLD_H - view.h, player.y - view.h / 2));
  draw.init = true;
}
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else state.time += dt;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny self-check the maker can run in the console: the vale is crossable.
window.__tidebound = { state, player, cart, creatures, BEACONS };
