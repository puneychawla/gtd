'use strict';
// ---------- the city: "Namma Bengaluru" (procedural but seeded) ----------
const T = 48;               // tile size in px
const BLOCK = 12;           // tiles per city block incl. road
const NB = 8;               // blocks per side
const MW = NB * BLOCK + 2;  // map width in tiles (extra 2 = border road)
const MH = MW;
const TL = { GRASS: 0, ROAD: 1, WALK: 2, BUILD: 3, WATER: 4, LOT: 5 };

// 0=N 1=E 2=S 3=W. India drives on the LEFT.
const DIRS = [
  { dx: 0, dy: -1, ang: -Math.PI / 2 },
  { dx: 1, dy: 0, ang: 0 },
  { dx: 0, dy: 1, ang: Math.PI / 2 },
  { dx: -1, dy: 0, ang: Math.PI },
];

const DISTRICTS = [
  'Yeshwanthpur', 'Malleshwaram', 'Hebbal', 'Whitefield',
  'Rajajinagar', 'MG Road', 'Indiranagar', 'Marathahalli',
  'Jayanagar', 'Koramangala', 'HSR Layout', 'Bellandur',
  'Banashankari', 'JP Nagar', 'BTM Layout', 'Electronic City',
];

const GANGS = {
  minutes:   { name: 'Flipkart Minutes', color: '#2874f0', accent: '#ffe11b' },
  blinkat:   { name: 'Blinkat', color: '#f8cb2e', accent: '#1b7a3a' },
  zipto:     { name: 'Zipto', color: '#7b2cbf', accent: '#ffffff' },
  instamort: { name: 'Instamort', color: '#f77f00', accent: '#ffffff' },
  press:     { name: 'Business Press', color: '#e9ecef', accent: '#d00000' },
};

const PLACE_DEFS = [
  { id: 'hq', bx: 3, by: 3, type: 'hq', name: 'Flipkart HQ', color: '#2874f0', roof: '#2874f0', label: 'FLIPKART HQ', icon: 'HQ' },
  { id: 'store1', bx: 2, by: 2, type: 'store', name: 'Minutes Dark Store · MG Road', color: '#2874f0', roof: '#ffe11b', label: 'MINUTES', icon: 'M' },
  { id: 'store2', bx: 5, by: 5, type: 'store', name: 'Minutes Dark Store · HSR', color: '#2874f0', roof: '#ffe11b', label: 'MINUTES', icon: 'M' },
  { id: 'store3', bx: 1, by: 6, type: 'store', name: 'Minutes Dark Store · Banashankari', color: '#2874f0', roof: '#ffe11b', label: 'MINUTES', icon: 'M' },
  { id: 'store4', bx: 6, by: 1, type: 'store', name: 'Minutes Dark Store · Whitefield', color: '#2874f0', roof: '#ffe11b', label: 'MINUTES', icon: 'M' },
  { id: 'store5', bx: 4, by: 6, type: 'store', name: 'Minutes Dark Store · BTM', color: '#2874f0', roof: '#ffe11b', label: 'MINUTES', icon: 'M' },
  { id: 'police', bx: 1, by: 4, type: 'police', name: 'Jayanagar Police Station', color: '#1d3557', roof: '#1d3557', label: 'POLICE', icon: 'P' },
  { id: 'hospital', bx: 5, by: 2, type: 'hospital', name: 'Indiranagar Hospital', color: '#f1faee', roof: '#f8f9fa', label: '+', icon: '+' },
  { id: 'paint1', bx: 6, by: 6, type: 'paint', name: 'Paint & Pray Garage', color: '#ff006e', roof: '#ff006e', label: 'PAINT & PRAY', icon: '$' },
  { id: 'paint2', bx: 1, by: 1, type: 'paint', name: 'Paint & Pray Garage', color: '#ff006e', roof: '#ff006e', label: 'PAINT & PRAY', icon: '$' },
  { id: 'chai1', bx: 3, by: 5, type: 'chai', name: 'Chai Point', color: '#9c6644', label: '', icon: 'C' },
  { id: 'chai2', bx: 6, by: 3, type: 'chai', name: 'Chai Point', color: '#9c6644', label: '', icon: 'C' },
  { id: 'chai3', bx: 0, by: 1, type: 'chai', name: 'Chai Point', color: '#9c6644', label: '', icon: 'C' },
  { id: 'exchange', bx: 0, by: 3, type: 'exchange', name: 'Stock Exchange Annex', color: '#6c757d', roof: '#495057', label: 'STOCK EXCHANGE', icon: '₹' },
  { id: 'walmart', bx: 6, by: 4, type: 'walmart', name: 'Walmart India Office', color: '#0071ce', roof: '#0071ce', label: 'WALMART INDIA', icon: 'W' },
  { id: 'oldoffice', bx: 2, by: 5, type: 'oldoffice', name: 'Old Koramangala Office', color: '#adb5bd', roof: '#adb5bd', label: 'OLD OFFICE', icon: 'O' },
  { id: 'blinkat', bx: 7, by: 0, type: 'rival', gang: 'blinkat', name: 'Blinkat Hub', color: '#f8cb2e', roof: '#f8cb2e', label: 'BLINKAT', icon: 'B' },
  { id: 'zipto', bx: 0, by: 7, type: 'rival', gang: 'zipto', name: 'Zipto Hub', color: '#7b2cbf', roof: '#7b2cbf', label: 'ZIPTO', icon: 'Z' },
  { id: 'instamort', bx: 7, by: 7, type: 'rival', gang: 'instamort', name: 'Instamort Hub', color: '#f77f00', roof: '#f77f00', label: 'INSTAMORT', icon: 'I' },
  { id: 'wh1', bx: 4, by: 0, type: 'warehouse', name: 'Vacant Warehouse · Hebbal', color: '#6d6875', roof: '#6d6875', label: 'WAREHOUSE', icon: 'W' },
  { id: 'wh2', bx: 7, by: 4, type: 'warehouse', name: 'Vacant Warehouse · Bellandur', color: '#6d6875', roof: '#6d6875', label: 'WAREHOUSE', icon: 'W' },
  { id: 'wh3', bx: 3, by: 7, type: 'warehouse', name: 'Vacant Warehouse · JP Nagar', color: '#6d6875', roof: '#6d6875', label: 'WAREHOUSE', icon: 'W' },
];

const BCOLORS = ['#c9a27e', '#d9b99b', '#b08968', '#e0d4b8', '#9fb1bc', '#d98c5f', '#a3c4bc',
  '#cfb997', '#8d99ae', '#e5989b', '#b7b7a4', '#ddbea9', '#90a955', '#f4a261'];

const World = {
  tiles: new Uint8Array(MW * MH),
  buildings: [], trees: [], places: [], lamps: [], blocks: [], decor: [],
  minimap: null,
};

function isVRoad(tx) { const m = tx % BLOCK; return m === 0 || m === 1; }
function isHRoad(ty) { const m = ty % BLOCK; return m === 0 || m === 1; }
function isIntersection(tx, ty) { return isVRoad(tx) && isHRoad(ty); }
function tileAt(tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MW || ty >= MH) return TL.BUILD;
  return World.tiles[ty * MW + tx];
}
function tileAtPx(x, y) { return tileAt(Math.floor(x / T), Math.floor(y / T)); }
function setTile(tx, ty, v) { if (tx >= 0 && ty >= 0 && tx < MW && ty < MH) World.tiles[ty * MW + tx] = v; }
function solidTile(t) { return t === TL.BUILD || t === TL.WATER; }
function walkableTile(t) { return t === TL.WALK || t === TL.LOT || t === TL.GRASS; }

// lane direction a car should travel on this road tile (-1 at intersections)
function laneDir(tx, ty) {
  const v = isVRoad(tx), h = isHRoad(ty);
  if (v && !h) return tx % BLOCK === 0 ? 0 : 2;
  if (h && !v) return ty % BLOCK === 0 ? 1 : 3;
  return -1;
}

function districtAt(x, y) {
  const bx = clamp(Math.floor(x / T / BLOCK), 0, NB - 1);
  const by = clamp(Math.floor(y / T / BLOCK), 0, NB - 1);
  return DISTRICTS[Math.floor(by / 2) * 4 + Math.floor(bx / 2)];
}

function placeById(id) { return World.places.find(p => p.id === id); }

function addBuilding(x, y, w, h, H, color, roof, label, R) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setTile(xx, yy, TL.BUILD);
  const details = [];
  if (R && !label) {
    const n = Math.floor(R() * 4) + 1;
    for (let i = 0; i < n; i++) {
      const kind = R() < 0.55 ? 'tank' : 'ac';
      details.push({ kind, x: 10 + R() * (w * T - 30), y: 10 + R() * (h * T - 30), s: 8 + R() * 8 });
    }
  }
  World.buildings.push({ x: x * T, y: y * T, w: w * T, h: h * T, H, color, roof: roof || shade(color, 0.18), label: label || '', details });
}

function genWorld() {
  const R = mulberry32(20261204);
  const rr = (a, b) => a + R() * (b - a);
  const rp = arr => arr[Math.floor(R() * arr.length)];
  const tiles = World.tiles;
  World.buildings = []; World.trees = []; World.places = []; World.lamps = []; World.blocks = []; World.decor = [];

  for (let y = 0; y < MH; y++)
    for (let x = 0; x < MW; x++)
      tiles[y * MW + x] = (isVRoad(x) || isHRoad(y)) ? TL.ROAD : TL.GRASS;

  for (let by = 0; by < NB; by++) for (let bx = 0; bx < NB; bx++) {
    const x0 = bx * BLOCK + 2, y0 = by * BLOCK + 2;
    for (let y = y0; y < y0 + 10; y++) for (let x = x0; x < x0 + 10; x++) {
      const ring = x === x0 || y === y0 || x === x0 + 9 || y === y0 + 9;
      setTile(x, y, ring ? TL.WALK : TL.LOT);
    }
    World.lamps.push({ x: x0 * T + 6, y: y0 * T + 6 }, { x: (x0 + 10) * T - 6, y: y0 * T + 6 },
      { x: x0 * T + 6, y: (y0 + 10) * T - 6 }, { x: (x0 + 10) * T - 6, y: (y0 + 10) * T - 6 });
    const ix = x0 + 1, iy = y0 + 1;
    const def = PLACE_DEFS.find(p => p.bx === bx && p.by === by);
    let type = def ? def.type : null;
    if (!type) { const r = R(); type = r < 0.66 ? 'build' : r < 0.82 ? 'park' : r < 0.88 ? 'lake' : 'plaza'; }
    World.blocks.push({ bx, by, type });
    genBlock(type, ix, iy, def, R, rr, rp);
    if (def) {
      const tx = bx * BLOCK + 6, ty = by * BLOCK + 11;
      const p = Object.assign({}, def, { tx, ty, x: (tx + 0.5) * T, y: (ty + 0.5) * T });
      if (def.type === 'warehouse') { p.zx = (ix + 4) * T; p.zy = (iy + 5.5) * T; }
      World.places.push(p);
    }
  }
  buildMinimap();
}

function addTree(x, y, R) { World.trees.push({ x, y, r: 13 + R() * 9, c: R() < 0.5 ? '#2d6a4f' : '#40916c' }); }

function genBlock(type, ix, iy, def, R, rr, rp) {
  const fillInterior = t => { for (let y = iy; y < iy + 8; y++) for (let x = ix; x < ix + 8; x++) setTile(x, y, t); };
  if (type === 'build' || type === 'chai') {
    const pat = R();
    let lots;
    if (pat < 0.4) lots = [[0, 0, 4, 4], [4, 0, 4, 4], [0, 4, 4, 4], [4, 4, 4, 4]];
    else if (pat < 0.6) lots = [[0, 0, 8, 4], [0, 4, 8, 4]];
    else if (pat < 0.8) lots = [[0, 0, 4, 8], [4, 0, 4, 8]];
    else lots = [[0, 0, 8, 8]];
    for (const [lx, ly, lw, lh] of lots) {
      const m = (lw >= 4 && lh >= 4 && R() < 0.5) ? 1 : 0;
      if (m && R() < 0.4) {
        for (let y = iy + ly; y < iy + ly + lh; y++) for (let x = ix + lx; x < ix + lx + lw; x++) setTile(x, y, TL.GRASS);
        addTree((ix + lx + 0.5) * T, (iy + ly + 0.5) * T, R);
        addTree((ix + lx + lw - 0.5) * T, (iy + ly + lh - 0.5) * T, R);
      }
      const big = lw * lh;
      addBuilding(ix + lx + m, iy + ly + m, lw - 2 * m, lh - 2 * m, rr(28, big > 30 ? 160 : 110), rp(BCOLORS), null, '', R);
    }
    return;
  }
  if (type === 'park') {
    fillInterior(TL.GRASS);
    const pond = R() < 0.5;
    if (pond) for (let y = iy + 3; y < iy + 5; y++) for (let x = ix + 3; x < ix + 5; x++) setTile(x, y, TL.WATER);
    const n = 10 + Math.floor(R() * 8);
    for (let i = 0; i < n; i++) {
      const x = (ix + 0.5 + R() * 7) * T, y = (iy + 0.5 + R() * 7) * T;
      if (pond && x > (ix + 2.5) * T && x < (ix + 5.5) * T && y > (iy + 2.5) * T && y < (iy + 5.5) * T) continue;
      addTree(x, y, R);
    }
    return;
  }
  if (type === 'lake') {
    fillInterior(TL.GRASS);
    for (let y = iy + 1; y < iy + 7; y++) for (let x = ix + 1; x < ix + 7; x++) setTile(x, y, TL.WATER);
    for (let i = 0; i < 8; i++) addTree((ix + 0.5 + (i % 4) * 2.3) * T, (iy + (i < 4 ? 0.5 : 7.5)) * T, R);
    return;
  }
  if (type === 'plaza') {
    World.decor.push({ kind: 'fountain', x: (ix + 4) * T, y: (iy + 4) * T });
    for (let i = 0; i < 6; i++) addTree((ix + 0.5 + R() * 7) * T, (iy + 0.5 + R() * 7) * T, R);
    return;
  }
  if (type === 'store') {
    addBuilding(ix, iy, 8, 3, rr(40, 90), rp(BCOLORS), null, '', R);
    addBuilding(ix + 2, iy + 4, 4, 2, 38, def.color, def.roof, def.label);
    return;
  }
  const L = {
    hq: [1, 1, 6, 5, 175], police: [1, 1, 6, 4, 60], hospital: [1, 1, 6, 5, 90], paint: [1, 1, 6, 4, 42],
    exchange: [1, 1, 6, 5, 135], walmart: [1, 1, 6, 5, 150], oldoffice: [1, 1, 5, 4, 70], rival: [1, 1, 6, 4, 55],
    warehouse: [1, 0, 6, 3, 34],
  }[type];
  if (L) {
    const [ox, oy, w, h, H] = L;
    addBuilding(ix + ox, iy + oy, w, h, H, def.color, def.roof, def.label);
    if (type !== 'warehouse') { addTree((ix + 0.5) * T, (iy + 7.4) * T, R); addTree((ix + 7.5) * T, (iy + 7.4) * T, R); }
  }
}

function buildMinimap() {
  const c = document.createElement('canvas');
  c.width = MW * 2; c.height = MH * 2;
  const g = c.getContext('2d');
  const col = { [TL.GRASS]: '#3f6d2c', [TL.ROAD]: '#5c6370', [TL.WALK]: '#8d8a82', [TL.BUILD]: '#262a31', [TL.WATER]: '#2f74ab', [TL.LOT]: '#77746e' };
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    g.fillStyle = col[tileAt(x, y)];
    g.fillRect(x * 2, y * 2, 2, 2);
  }
  for (const b of World.buildings) if (b.label) {
    g.fillStyle = b.roof;
    g.fillRect(b.x / T * 2, b.y / T * 2, b.w / T * 2, b.h / T * 2);
  }
  World.minimap = c;
}

// BFS distance field over road tiles (used by police, rivals and GPS)
const _bfsQueue = new Int32Array(MW * MH);
function bfsRoads(field, sx, sy) {
  field.fill(-1);
  if (tileAt(sx, sy) !== TL.ROAD) return;
  let qh = 0, qt = 0;
  field[sy * MW + sx] = 0;
  _bfsQueue[qt++] = sy * MW + sx;
  while (qh < qt) {
    const i = _bfsQueue[qh++];
    const x = i % MW, y = (i / MW) | 0, d = field[i] + 1;
    if (x > 0) { const j = i - 1; if (field[j] < 0 && World.tiles[j] === TL.ROAD) { field[j] = d; _bfsQueue[qt++] = j; } }
    if (x < MW - 1) { const j = i + 1; if (field[j] < 0 && World.tiles[j] === TL.ROAD) { field[j] = d; _bfsQueue[qt++] = j; } }
    if (y > 0) { const j = i - MW; if (field[j] < 0 && World.tiles[j] === TL.ROAD) { field[j] = d; _bfsQueue[qt++] = j; } }
    if (y < MH - 1) { const j = i + MW; if (field[j] < 0 && World.tiles[j] === TL.ROAD) { field[j] = d; _bfsQueue[qt++] = j; } }
  }
}

function nearestRoadTile(x, y) {
  const tx = Math.floor(x / T), ty = Math.floor(y / T);
  if (tileAt(tx, ty) === TL.ROAD) return { tx, ty };
  for (let r = 1; r < 10; r++) {
    let best = null, bd = 1e9;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
      if (tileAt(tx + dx, ty + dy) === TL.ROAD) {
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = { tx: tx + dx, ty: ty + dy }; }
      }
    }
    if (best) return best;
  }
  return { tx: 0, ty: 0 };
}

// walk "downhill" on a BFS field a few steps; returns a world-space point to aim at
function flowStep(x, y, field, steps = 3) {
  let { tx, ty } = nearestRoadTile(x, y);
  let v = field[ty * MW + tx];
  if (v < 0) return null;
  for (let s = 0; s < steps && v > 0; s++) {
    let bx = tx, by = ty, bv = v;
    for (const d of DIRS) {
      const nx = tx + d.dx, ny = ty + d.dy;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const nv = field[ny * MW + nx];
      if (nv >= 0 && nv < bv) { bv = nv; bx = nx; by = ny; }
    }
    if (bx === tx && by === ty) break;
    tx = bx; ty = by; v = bv;
  }
  return { x: (tx + 0.5) * T, y: (ty + 0.5) * T, left: v };
}

function lineOfSight(ax, ay, bx, by) {
  const d = dist(ax, ay, bx, by), n = Math.ceil(d / (T / 3));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (tileAtPx(ax + (bx - ax) * t, ay + (by - ay) * t) === TL.BUILD) return false;
  }
  return true;
}

// random sidewalk spot between minT and maxT tiles away
function randomSidewalk(fx, fy, minT, maxT) {
  for (let i = 0; i < 400; i++) {
    const tx = randInt(2, MW - 3), ty = randInt(2, MH - 3);
    if (tileAt(tx, ty) !== TL.WALK) continue;
    const d = dist(fx, fy, (tx + 0.5) * T, (ty + 0.5) * T) / T;
    if (d >= minT && d <= maxT) return { x: (tx + 0.5) * T, y: (ty + 0.5) * T };
  }
  const p = placeById('hq');
  return { x: p.x, y: p.y };
}
