// Tidebound Vale: the world itself. A seeded valley of grass, forest, a lake,
// a river, fields and northern peaks, with named landmarks, roads between
// them, and everything solid or collectable the hero can meet on the way.

export const WORLD_W = 3400;
export const WORLD_H = 2500;
export const TILE = 34;
export const VALE_MOTTO = 'Five flames against the storm tide';

export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry(20261224);

// Smooth value noise: a coarse random grid, bilinearly interpolated.
const GRID = 90;
const grid = new Float32Array(GRID * GRID);
for (let i = 0; i < grid.length; i++) grid[i] = rng();
export function noise(x, y, scale) {
  const gx = (x / WORLD_W) * scale, gy = (y / WORLD_H) * scale;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const at = (i, j) => grid[((j % GRID + GRID) % GRID) * GRID + ((i % GRID + GRID) % GRID)];
  return at(x0, y0) * (1 - sx) * (1 - sy) + at(x0 + 1, y0) * sx * (1 - sy) +
         at(x0, y0 + 1) * (1 - sx) * sy + at(x0 + 1, y0 + 1) * sx * sy;
}

export const LANDMARKS = [
  { id: 'village', name: 'Emberwick Village', x: 1500, y: 1780, icon: '⌂' },
  { id: 'windmill', name: 'Galeheart Windmill', x: 620, y: 1420, icon: '✦' },
  { id: 'lighthouse', name: 'Tidewatch Lighthouse', x: 2980, y: 1620, icon: '♜' },
  { id: 'ruins', name: 'Sunken Ruins', x: 2620, y: 620, icon: '♞' },
  { id: 'peak', name: 'Howling Peak', x: 1180, y: 420, icon: '▲' },
  { id: 'grove', name: 'Firefly Grove', x: 760, y: 760, icon: '❀' },
  { id: 'lake', name: 'Mirror Lake', x: 2280, y: 1380, icon: '≈' },
  { id: 'fields', name: 'Golden Fields', x: 980, y: 1980, icon: '≋' },
];

// The five tide beacons the hero must relight, in quest order.
export const BEACONS = [
  { id: 'b1', name: 'Windmill Beacon', x: 700, y: 1330, hue: 42 },
  { id: 'b2', name: 'Grove Beacon', x: 820, y: 700, hue: 130 },
  { id: 'b3', name: 'Peak Beacon', x: 1240, y: 470, hue: 205 },
  { id: 'b4', name: 'Ruins Beacon', x: 2560, y: 700, hue: 275 },
  { id: 'b5', name: 'Lighthouse Beacon', x: 2910, y: 1540, hue: 8 },
];

// Roads: polylines the hero (and the wind-cart) can follow between landmarks.
export const ROADS = [
  [[1500, 1780], [1180, 1660], [900, 1520], [650, 1450]],            // village -> windmill
  [[650, 1450], [700, 1120], [760, 820]],                            // windmill -> grove
  [[760, 820], [950, 620], [1150, 480]],                             // grove -> peak
  [[1150, 480], [1650, 520], [2150, 580], [2580, 650]],              // peak -> ruins
  [[2580, 650], [2750, 1050], [2920, 1500]],                         // ruins -> lighthouse
  [[1500, 1780], [1950, 1760], [2450, 1700], [2920, 1580]],          // village -> lighthouse
  [[1500, 1780], [1280, 1940], [1020, 2010]],                        // village -> fields
  [[1500, 1780], [1720, 1560], [2050, 1440], [2260, 1400]],          // village -> lake dock
];

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}
export function roadDistance(x, y) {
  let best = 1e9;
  for (const road of ROADS)
    for (let i = 0; i < road.length - 1; i++)
      best = Math.min(best, distToSegment(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return best;
}

// Elevation shapes the coast, the lake basin and the northern range.
export function elevation(x, y) {
  let e = 0.20 + noise(x, y, 5) * 0.5 + noise(x + 900, y + 400, 11) * 0.28 + noise(x, y, 26) * 0.14;
  const north = Math.max(0, 1 - y / 900);            // mountains rise to the north
  e += north * north * 0.68;
  const lakeD = Math.hypot(x - 2380, (y - 1320) * 1.35) / 500;
  e -= Math.max(0, 1 - lakeD) * 0.58;                // Mirror Lake basin
  const riverX = 1960 + Math.sin(y / 420) * 190;     // the river runs south from the lake
  const riverD = Math.abs(x - riverX) / 105;
  if (y > 1300) e -= Math.max(0, 1 - riverD) * 0.46;
  const edge = Math.min(x, y, WORLD_W - x, WORLD_H - y) / 230;
  e -= Math.max(0, 1 - edge) * 0.52;                 // the vale is ringed by sea
  // Settled places and the roads between them always stand on dry land.
  for (const lm of LANDMARKS) {
    if (lm.id === 'lake' || lm.id === 'fields') continue;
    const d = Math.hypot(x - lm.x, y - lm.y);
    if (d < 340) e = Math.max(e, 0.62 - d / 1400);
  }
  for (const b of BEACONS) {
    const d = Math.hypot(x - b.x, y - b.y);
    if (d < 240) e = Math.max(e, 0.60 - d / 1600);
  }
  if (roadDistance(x, y) < 84) e = Math.max(e, 0.54);
  return e;
}

export const TERRAIN = { DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, MEADOW: 4, FOREST: 5, ROCK: 6, SNOW: 7, ROAD: 8, FIELD: 9, PLAZA: 10 };
// Terrain is sampled on a 17px grid and cached: the renderer and the
// simulation ask thousands of times a frame, the vale never changes.
const TCELL = 17, TCOLS = Math.ceil(WORLD_W / TCELL), TROWS = Math.ceil(WORLD_H / TCELL);
let terrainGrid = null;
export function terrainAt(x, y) {
  if (!terrainGrid) {
    terrainGrid = new Uint8Array(TCOLS * TROWS);
    for (let r = 0; r < TROWS; r++)
      for (let c = 0; c < TCOLS; c++)
        terrainGrid[r * TCOLS + c] = sampleTerrain(c * TCELL + 8, r * TCELL + 8);
  }
  const c = Math.max(0, Math.min(TCOLS - 1, Math.floor(x / TCELL)));
  const r = Math.max(0, Math.min(TROWS - 1, Math.floor(y / TCELL)));
  return terrainGrid[r * TCOLS + c];
}
function sampleTerrain(x, y) {
  if (roadDistance(x, y) < 30) return TERRAIN.ROAD;
  const villageD = Math.hypot(x - 1500, y - 1780);
  if (villageD < 305) return TERRAIN.PLAZA;
  const fieldD = Math.hypot((x - 980) / 1.5, y - 2000);
  const e = elevation(x, y);
  if (e < 0.30) return TERRAIN.DEEP;
  if (e < 0.42) return TERRAIN.WATER;
  if (e < 0.49) return TERRAIN.SAND;
  if (fieldD < 330 && e < 0.85) return TERRAIN.FIELD;
  if (e > 1.08) return TERRAIN.SNOW;
  if (e > 0.92) return TERRAIN.ROCK;
  const forest = noise(x + 3000, y + 1200, 7);
  if (forest > 0.58 && e > 0.42) return TERRAIN.FOREST;
  if (noise(x + 600, y + 2600, 9) > 0.62) return TERRAIN.MEADOW;
  return TERRAIN.GRASS;
}
export function isWater(x, y) {
  const t = terrainAt(x, y);
  return t === TERRAIN.WATER || t === TERRAIN.DEEP;
}
export function walkable(x, y) {
  if (x < 40 || y < 40 || x > WORLD_W - 40 || y > WORLD_H - 40) return false;
  const t = terrainAt(x, y);
  return t !== TERRAIN.DEEP && t !== TERRAIN.SNOW;
}

// ---- placed things -------------------------------------------------------
export const houses = [];
{
  const spots = [[1360, 1680], [1620, 1660], [1330, 1900], [1660, 1910], [1500, 1610], [1240, 1790], [1760, 1790], [1460, 1960]];
  const roofs = ['#b5523c', '#8c5a8e', '#3e7d8c', '#c07a2e', '#7a9e43', '#a83e5c', '#5468b0', '#b5523c'];
  spots.forEach(([x, y], i) => houses.push({ x, y, w: 92 + (i % 3) * 14, h: 74, roof: roofs[i], seed: i * 7 + 3 }));
}
export const trees = [], rocks = [], flowers = [], tufts = [], fences = [];
{
  const r = mulberry(777);
  for (let i = 0; i < 2600 && trees.length < 620; i++) {
    const x = 60 + r() * (WORLD_W - 120), y = 60 + r() * (WORLD_H - 120);
    const t = terrainAt(x, y);
    if ((t === TERRAIN.FOREST || (t === TERRAIN.GRASS && r() < 0.25)) && roadDistance(x, y) > 56 &&
        Math.hypot(x - 1500, y - 1780) > 260)
      trees.push({ x, y, s: 0.75 + r() * 0.8, pine: y < 950 || r() < 0.35, hue: r() });
  }
  for (let i = 0; i < 900 && rocks.length < 190; i++) {
    const x = 60 + r() * (WORLD_W - 120), y = 60 + r() * (WORLD_H - 120);
    const t = terrainAt(x, y);
    if ((t === TERRAIN.ROCK || t === TERRAIN.SAND || r() < 0.08) && roadDistance(x, y) > 44)
      rocks.push({ x, y, s: 0.5 + r() * 1.3, seed: r() * 9 });
  }
  for (let i = 0; i < 700; i++) {
    const x = 60 + r() * (WORLD_W - 120), y = 60 + r() * (WORLD_H - 120);
    const t = terrainAt(x, y);
    if (t === TERRAIN.MEADOW || t === TERRAIN.GRASS) flowers.push({ x, y, c: ['#ffd166', '#ef6f9c', '#ffffff', '#9b7ede'][i % 4] });
    if (t === TERRAIN.FIELD) tufts.push({ x, y, s: 0.8 + r() * 0.6 });
  }
  for (let i = 0; i < 26; i++) fences.push({ x: 760 + i * 34, y: 1860 + Math.sin(i / 4) * 22 });
}

export const shards = [], herbs = [], chests = [];
{
  const r = mulberry(4242);
  while (shards.length < 30) {
    const x = 120 + r() * (WORLD_W - 240), y = 120 + r() * (WORLD_H - 240);
    if (walkable(x, y) && !isWater(x, y)) shards.push({ x, y, taken: false, bob: r() * 6 });
  }
  while (herbs.length < 14) {
    const x = 120 + r() * (WORLD_W - 240), y = 120 + r() * (WORLD_H - 240);
    const t = terrainAt(x, y);
    if (t === TERRAIN.FOREST || t === TERRAIN.MEADOW) herbs.push({ x, y, taken: false });
  }
  chests.push(
    { x: 2620, y: 560, opened: false, loot: 'a Sunken Crown (+2 hearts)' },
    { x: 760, y: 820, opened: false, loot: 'Firefly Lantern (glows at night)' },
    { x: 1180, y: 380, opened: false, loot: 'Peak Boots (faster sprint)' },
    { x: 2980, y: 1740, opened: false, loot: '60 gold doubloons' },
  );
}

export const NPCS = [
  { name: 'Elder Maren', x: 1500, y: 1720, home: [1500, 1720], color: '#7a4a9e', line: 'The five tide beacons have gone dark, Wren. Relight them before the storm tide comes!' },
  { name: 'Bram the Smith', x: 1400, y: 1830, home: [1400, 1830], color: '#b5523c', line: 'Slimes nest by every beacon. Swing with F or click — and mind your hearts.' },
  { name: 'Pip', x: 1600, y: 1860, home: [1600, 1860], color: '#3e9e6b', line: 'The wind-cart is by the plaza! Press E to ride. It is MUCH faster than legs.' },
  { name: 'Sella', x: 2280, y: 1460, home: [2280, 1460], color: '#3e7d8c', line: 'Mirror Lake is calm today. Shards glint in the shallows if you swim out.' },
  { name: 'Old Fen', x: 640, y: 1500, home: [640, 1500], color: '#c07a2e', line: 'Galeheart windmill turns for no one. The beacon up the hill is yours to light.' },
];

export function solidAt(x, y) {
  for (const h of houses) if (Math.abs(x - h.x) < h.w / 2 + 6 && Math.abs(y - h.y) < h.h / 2 + 4) return true;
  for (const t of trees) if (Math.hypot(x - t.x, y - t.y) < 13 * t.s) return true;
  for (const r of rocks) if (r.s > 0.9 && Math.hypot(x - r.x, y - r.y) < 16 * r.s) return true;
  if (Math.hypot(x - 620, y - 1420) < 52) return true;    // windmill
  if (Math.hypot(x - 2980, y - 1620) < 44) return true;   // lighthouse
  for (const b of BEACONS) if (Math.hypot(x - b.x, y - b.y) < 26) return true;
  return false;
}
