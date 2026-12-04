'use strict';
// ---------- game state, loop, input, camera, rendering ----------
const SAVE_KEY = 'gtd_bengaluru_save_v1';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const lightC = document.createElement('canvas');
const lctx = lightC.getContext('2d');
let W = 800, H = 600, DPR = 1;

const G = {
  state: 'title', paused: false, time: 0, hour: 9, money: 150, story: 0,
  heat: 0, wanted: 0, minWanted: 0, escapeT: 0, bustT: 0, policeCd: 0,
  player: null, vehicles: [], peds: [], projectiles: [], particles: [], popups: [], skids: [],
  flow: new Int16Array(MW * MH), flowT: 0, gpsField: new Int16Array(MW * MH), gpsPath: [], gpsT: 0,
  target: null, zones: [], tokens: [], carrying: null, mission: null, missionCd: 0,
  stats: null, subs: [], banner: null, overlay: null, shake: 0, hurtFlash: 0, prompt: '',
  cam: { x: 0, y: 0, zoom: 1 }, popT: 0, news: [], extraStores: [], tutorialDone: false,
  zoneToast: null, lastDistrict: '', saveT: 0,
};

// ---------------- input ----------------
const Input = {
  keys: {}, pressed: {}, mouse: { x: 0, y: 0, clicked: false }, joy: { x: 0, y: 0, active: false },
  touch: { action: false, sprint: false },
};
const key = k => !!Input.keys[k];
const wasPressed = k => !!Input.pressed[k];
function moveInput() {
  let x = (key('d') || key('arrowright') ? 1 : 0) - (key('a') || key('arrowleft') ? 1 : 0);
  let y = (key('s') || key('arrowdown') ? 1 : 0) - (key('w') || key('arrowup') ? 1 : 0);
  if (Input.joy.active) { x += Input.joy.x; y += Input.joy.y; }
  return { x, y };
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (!Input.keys[k]) Input.pressed[k] = true;
  Input.keys[k] = true;
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k) && G.state === 'play') e.preventDefault();
  Sound.init();
});
addEventListener('keyup', e => { Input.keys[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { Input.keys = {}; });
canvas.addEventListener('mousemove', e => { Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; });
canvas.addEventListener('mousedown', e => {
  Sound.init();
  Input.mouse.x = e.clientX; Input.mouse.y = e.clientY;
  if (G.state === 'play' && !G.paused && e.button === 0) Input.mouse.clicked = true;
});

function setupTouch() {
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (!isTouch) return;
  document.getElementById('touch').classList.remove('hidden');
  G.touchMode = true;
  const joy = document.getElementById('joy'), knob = document.getElementById('joyKnob');
  let id = null, ox = 0, oy = 0;
  joy.addEventListener('touchstart', e => {
    e.preventDefault(); Sound.init();
    const t = e.changedTouches[0]; id = t.identifier;
    const r = joy.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2;
    Input.joy.active = true;
  }, { passive: false });
  joy.addEventListener('touchmove', e => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === id) {
      let dx = (t.clientX - ox) / 50, dy = (t.clientY - oy) / 50;
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      Input.joy.x = dx; Input.joy.y = dy;
      knob.style.transform = `translate(${dx * 40}px, ${dy * 40}px)`;
    }
  }, { passive: false });
  const end = e => {
    for (const t of e.changedTouches) if (t.identifier === id) {
      id = null; Input.joy.active = false; Input.joy.x = 0; Input.joy.y = 0; knob.style.transform = '';
    }
  };
  joy.addEventListener('touchend', end); joy.addEventListener('touchcancel', end);
  document.querySelectorAll('#touch [data-btn]').forEach(b => {
    const name = b.dataset.btn;
    b.addEventListener('touchstart', e => {
      e.preventDefault(); Sound.init();
      if (name === 'action') { Input.touch.action = true; Input.touch.actionTap = true; }
      else if (name === 'sprint') Input.touch.sprint = true;
      else if (name === 'map') { if (G.paused) closeOverlays(); else openMap(); }
      else if (name === 'phone') { if (G.paused) closeOverlays(); else openPhone(); }
      else Input.touch[name] = true;
    }, { passive: false });
    b.addEventListener('touchend', e => {
      e.preventDefault();
      if (name === 'action') Input.touch.action = false;
      if (name === 'sprint') Input.touch.sprint = false;
    }, { passive: false });
  });
}

// ---------------- setup ----------------
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  lightC.width = Math.ceil(W / 2); lightC.height = Math.ceil(H / 2);
}

function saveGame() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      story: G.story, money: G.money, stats: G.stats, tutorialDone: G.tutorialDone, extraStores: G.extraStores, hour: G.hour,
    }));
  } catch (e) { /* private mode etc. */ }
}
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { return null; } }

function newGame(save) {
  G.money = save ? save.money : 150;
  G.story = save ? save.story : 0;
  G.stats = Object.assign({ deliveries: 0, distance: 0, crashes: 0, jacked: 0, busted: 0, wasted: 0, rating: 4.5, playtime: 0 }, save ? save.stats : {});
  G.tutorialDone = save ? !!save.tutorialDone : false;
  G.extraStores = save ? save.extraStores || [] : [];
  G.hour = save ? save.hour || 9 : 9;
  G.vehicles = []; G.peds = []; G.projectiles = []; G.particles = []; G.popups = []; G.skids = [];
  G.heat = 0; G.wanted = 0; G.minWanted = 0; G.mission = null; G.target = null; G.zones = []; G.tokens = []; G.subs = [];
  const s = placeById('store1');
  G.player = { x: s.x - 2 * T, y: s.y, vx: 0, vy: 0, angle: 0, hp: 100, maxHp: 100, stamina: 1, vehicle: null, lastVehicle: null, parcels: 12, punchCd: 0, throwCd: 0, walkPh: 0, inv: 0, punchAnim: 0 };
  const sc = makeVehicle('scooter', s.x + 2 * T, s.y, 0, { color: '#2874f0', gang: 'minutes', keep: true });
  sc.mine = true; G.vehicles.push(sc);
  G.cam.x = G.player.x; G.cam.y = G.player.y;
  populateInitial();
  refreshTicker();
}

function startPlay(fresh) {
  const save = fresh ? null : loadSave();
  if (fresh) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  newGame(save);
  G.state = 'play';
  document.getElementById('title').classList.add('hidden');
  Sound.init();
  if (!G.tutorialDone) Tutorial.start();
  else banner('NAMMA BENGALURU', G.story < STORY.length ? 'Head to the yellow ! for your next mission' : 'Free roam — keep delivering', '#ffe11b', 3.5);
}

// ---------------- death / arrest ----------------
function wasted() {
  if (G.overlay) return;
  G.stats.wasted++;
  G.overlay = { type: 'WASTED', sub: 'Hospital bill: ' + fmtMoney(Math.min(G.money, 100 + G.money * 0.1)), t: 3.2, where: 'hospital' };
  Sound.fail();
}
function busted() {
  if (G.overlay) return;
  G.stats.busted++;
  G.overlay = { type: 'BUSTED', sub: 'Fine paid: ' + fmtMoney(Math.min(G.money, 100 + G.money * 0.1)), t: 3.2, where: 'police' };
  Sound.fail();
}
function finishOverlay() {
  const o = G.overlay;
  G.overlay = null;
  G.money = Math.max(0, G.money - Math.min(G.money, 100 + G.money * 0.1));
  if (G.mission) endMission(false, o.type === 'WASTED' ? 'You got wasted.' : 'You got busted.');
  if (G.player.vehicle) playerExit(true);
  const p = placeById(o.where);
  G.player.x = p.x; G.player.y = p.y; G.player.hp = G.player.maxHp; G.player.vx = 0; G.player.vy = 0;
  G.heat = 0; G.wanted = 0; G.minWanted = 0; G.bustT = 0; G.escapeT = 0;
  G.vehicles = G.vehicles.filter(v => !(v.driver === 'police' && !v.kin) && !(v.driver === 'none' && v.type === 'police'));
  for (const c of G.peds) if (c.kind === 'cop') c.dead = true;
  G.cam.x = p.x; G.cam.y = p.y;
  saveGame();
}

// ---------------- update ----------------
function update(dt) {
  G.time += dt;
  G.stats.playtime += dt;
  G.hour = (G.hour + dt / 30) % 24;
  G.shake = Math.max(0, G.shake - dt * 30);
  G.hurtFlash = Math.max(0, G.hurtFlash - dt);
  G.player.inv = Math.max(0, G.player.inv - dt);
  G.player.punchAnim = Math.max(0, G.player.punchAnim - dt);
  if (G.banner) G.banner.t -= dt;
  if (G.subs.length) { G.subs[0].t -= dt; if (G.subs[0].t <= 0) G.subs.shift(); }
  if (G.zoneToast) G.zoneToast.t -= dt;
  if (G.overlay) { G.overlay.t -= dt; if (G.overlay.t <= 0) finishOverlay(); }

  updatePlayer(dt);
  updateVehicles(dt);
  vehicleCollisions();
  for (const p of G.peds) updatePed(p, dt);
  pedCollisions();
  updateProjectiles(dt);
  updateParticles(dt);
  updateWanted(dt);
  maintainPopulation(dt);

  G.flowT -= dt;
  if (G.flowT <= 0) {
    G.flowT = 0.5;
    const P = playerPos(), r = nearestRoadTile(P.x, P.y);
    bfsRoads(G.flow, r.tx, r.ty);
  }
  G.gpsT -= dt;
  if (G.gpsT <= 0) { G.gpsT = 0.6; computeGps(); }

  if (!G.overlay && G.player.hp <= 0) wasted();
  updateMission(dt);
  if (!Tutorial.active) updateInteractions(dt); else G.prompt = '';
  Tutorial.update();

  const d = districtAt(playerPos().x, playerPos().y);
  if (d !== G.lastDistrict) { G.lastDistrict = d; G.zoneToast = { text: d, t: 3 }; }
  G.saveT += dt;
  if (G.saveT > 30) { G.saveT = 0; saveGame(); }
}

function computeGps() {
  G.gpsPath = [];
  if (!G.target) return;
  const tr = nearestRoadTile(G.target.x, G.target.y);
  bfsRoads(G.gpsField, tr.tx, tr.ty);
  const P = playerPos();
  let { tx, ty } = nearestRoadTile(P.x, P.y);
  let v = G.gpsField[ty * MW + tx];
  if (v < 0) return;
  G.gpsPath.push({ x: P.x, y: P.y });
  for (let i = 0; i < 400 && v > 0; i++) {
    let bx = tx, by = ty, bv = v;
    for (const d of DIRS) {
      const nx = tx + d.dx, ny = ty + d.dy;
      if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
      const nv = G.gpsField[ny * MW + nx];
      if (nv >= 0 && nv < bv) { bv = nv; bx = nx; by = ny; }
    }
    if (bx === tx && by === ty) break;
    tx = bx; ty = by; v = bv;
    G.gpsPath.push({ x: (tx + 0.5) * T, y: (ty + 0.5) * T });
  }
  G.gpsPath.push({ x: G.target.x, y: G.target.y });
}

function handleGlobalKeys() {
  if (G.state !== 'play') return;
  if (wasPressed('n')) { const on = Sound.toggle(); banner(on ? 'SOUND ON' : 'SOUND OFF', '', '#fff', 1.2); }
  if (wasPressed('m')) { if (G.paused) { closeOverlays(); } else openMap(); }
  if (wasPressed('p') || wasPressed('escape') || wasPressed('tab')) { if (G.paused) closeOverlays(); else openPhone(); }
}

// ---------------- camera ----------------
function updateCamera(dt) {
  const P = playerPos(), v = G.player.vehicle, spd = v ? vSpeed(v) : 0;
  const look = v ? 0.45 : 0.2;
  const tx = P.x + P.vx * look, ty = P.y + P.vy * look;
  const k = 1 - Math.exp(-dt * 5);
  G.cam.x += (tx - G.cam.x) * k; G.cam.y += (ty - G.cam.y) * k;
  const viewTiles = v ? 12 + spd / 40 : 10.5;
  const zt = clamp(Math.sqrt(W * H) / (viewTiles * T * 1.3), 0.35, 1.7);
  G.cam.zoom += (zt - G.cam.zoom) * (1 - Math.exp(-dt * 2));
}
function worldToScreen(x, y) { return { x: (x - G.cam.x) * G.cam.zoom + W / 2, y: (y - G.cam.y) * G.cam.zoom + H / 2 }; }
function screenToWorld(x, y) { return { x: (x - W / 2) / G.cam.zoom + G.cam.x, y: (y - H / 2) / G.cam.zoom + G.cam.y }; }

// ---------------- rendering ----------------
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#3f6d2c'; ctx.fillRect(0, 0, W, H);
  if (!G.player) return;
  const z = G.cam.zoom;
  const sx = (Math.random() - 0.5) * G.shake, sy = (Math.random() - 0.5) * G.shake;
  ctx.setTransform(DPR * z, 0, 0, DPR * z, DPR * (W / 2 - G.cam.x * z + sx), DPR * (H / 2 - G.cam.y * z + sy));
  const vx0 = G.cam.x - W / 2 / z - T, vy0 = G.cam.y - H / 2 / z - T, vx1 = G.cam.x + W / 2 / z + T, vy1 = G.cam.y + H / 2 / z + T;
  const view = { vx0, vy0, vx1, vy1 };
  drawGround(view);
  drawSkids();
  drawGpsLine();
  drawMarkers();
  const inView = e => e.x > vx0 - 60 && e.x < vx1 + 60 && e.y > vy0 - 60 && e.y < vy1 + 60;
  for (const p of G.peds) if (p.state === 'ko' && inView(p)) drawPed(p);
  for (const v of G.vehicles) if (inView(v)) drawVehicle(v);
  for (const p of G.peds) if (p.state !== 'ko' && inView(p)) drawPed(p);
  if (!G.player.vehicle) drawPlayer();
  for (const pr of G.projectiles) drawParcel(pr);
  drawTrees(view);
  drawBuildings(view);
  drawParticles();
  drawPopups();
  drawNight();
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.state === 'play') drawHUD(ctx);
}

function drawGround(v) {
  const tx0 = Math.max(0, Math.floor(v.vx0 / T)), ty0 = Math.max(0, Math.floor(v.vy0 / T));
  const tx1 = Math.min(MW - 1, Math.floor(v.vx1 / T)), ty1 = Math.min(MH - 1, Math.floor(v.vy1 / T));
  // void outside the map
  ctx.fillStyle = '#1d3b57'; ctx.fillRect(v.vx0, v.vy0, v.vx1 - v.vx0, v.vy1 - v.vy0);
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const t = tileAt(tx, ty), x = tx * T, y = ty * T;
    if (t === TL.GRASS) { ctx.fillStyle = hash2(tx, ty) < 0.5 ? '#4f7f36' : '#55873a'; ctx.fillRect(x, y, T + 0.5, T + 0.5); }
    else if (t === TL.WALK) {
      ctx.fillStyle = '#a8a397'; ctx.fillRect(x, y, T + 0.5, T + 0.5);
      ctx.fillStyle = '#b5b0a4'; ctx.fillRect(x + 2, y + 2, T / 2 - 3, T / 2 - 3); ctx.fillRect(x + T / 2 + 1, y + T / 2 + 1, T / 2 - 3, T / 2 - 3);
    } else if (t === TL.LOT) { ctx.fillStyle = '#8c8982'; ctx.fillRect(x, y, T + 0.5, T + 0.5); }
    else if (t === TL.WATER) {
      ctx.fillStyle = '#2f6f9f'; ctx.fillRect(x, y, T + 0.5, T + 0.5);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2; ctx.beginPath();
      const o = Math.sin(G.time * 2 + tx + ty) * 6;
      ctx.moveTo(x + 6 + o, y + 16); ctx.lineTo(x + 22 + o, y + 16); ctx.moveTo(x + 24 - o, y + 34); ctx.lineTo(x + 40 - o, y + 34); ctx.stroke();
    } else if (t === TL.ROAD) {
      ctx.fillStyle = '#3b3e44'; ctx.fillRect(x, y, T + 0.5, T + 0.5);
      if (hash2(tx, ty) < 0.04) { ctx.fillStyle = '#2c2e33'; ctx.beginPath(); ctx.ellipse(x + 20, y + 26, 9, 6, 0.4, 0, TAU); ctx.fill(); } // pothole!
      const vr = isVRoad(tx), hr = isHRoad(ty);
      ctx.fillStyle = '#e9d8a6';
      if (vr && !hr && tx % BLOCK === 0 && ty % 2 === 0) ctx.fillRect(x + T - 1.5, y + 8, 3, 30);
      if (hr && !vr && ty % BLOCK === 0 && tx % 2 === 0) ctx.fillRect(x + 8, y + T - 1.5, 30, 3);
      ctx.fillStyle = 'rgba(240,240,240,0.75)';
      if (vr && !hr && (ty % BLOCK === 2 || ty % BLOCK === 11)) for (let i = 0; i < 5; i++) ctx.fillRect(x + 3 + i * 9, y + 8, 5, T - 16);
      if (hr && !vr && (tx % BLOCK === 2 || tx % BLOCK === 11)) for (let i = 0; i < 5; i++) ctx.fillRect(x + 8, y + 3 + i * 9, T - 16, 5);
    } else { ctx.fillStyle = '#4a4a4a'; ctx.fillRect(x, y, T + 0.5, T + 0.5); }
  }
  for (const d of World.decor) {
    if (d.x < v.vx0 - 60 || d.x > v.vx1 + 60 || d.y < v.vy0 - 60 || d.y > v.vy1 + 60) continue;
    ctx.fillStyle = '#ced4da'; ctx.beginPath(); ctx.arc(d.x, d.y, 40, 0, TAU); ctx.fill();
    ctx.fillStyle = '#4ea8de'; ctx.beginPath(); ctx.arc(d.x, d.y, 32, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(d.x, d.y, 8 + Math.sin(G.time * 4) * 2, 0, TAU); ctx.fill();
  }
}

function drawSkids() {
  ctx.fillStyle = '#111';
  for (const s of G.skids) { ctx.globalAlpha = s.a; ctx.fillRect(s.x - 3, s.y - 3, 6, 6); }
  ctx.globalAlpha = 1;
}

function drawGpsLine() {
  if (G.gpsPath.length < 2 || !G.target) return;
  ctx.strokeStyle = G.target.color; ctx.globalAlpha = 0.35; ctx.lineWidth = 6; ctx.setLineDash([14, 14]);
  ctx.lineDashOffset = -G.time * 40;
  ctx.beginPath();
  const n = Math.min(G.gpsPath.length, 60);
  for (let i = 0; i < n; i++) { const p = G.gpsPath[i]; i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
  ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
}

function ringMarker(x, y, r, color, icon) {
  const pulse = 1 + Math.sin(G.time * 4) * 0.08;
  ctx.globalAlpha = 0.25; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r * pulse, 0, TAU); ctx.fill();
  ctx.globalAlpha = 0.9; ctx.strokeStyle = color; ctx.lineWidth = 4; ctx.stroke(); ctx.globalAlpha = 1;
  if (icon) {
    const bob = Math.sin(G.time * 3) * 5;
    ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 34 + bob, 14, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#000'; ctx.font = 'bold 18px Rajdhani, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(icon, x, y - 33 + bob);
  }
}

function drawMarkers() {
  if (!G.mission && G.story < STORY.length && !Tutorial.active) { const g = placeById(STORY[G.story].giver); ringMarker(g.x, g.y, 34, '#ffe11b', '!'); }
  for (const s of storePlaces()) ringMarker(s.x, s.y, 30, '#2874f0', 'M');
  for (const p of World.places) {
    if (p.type === 'chai') ringMarker(p.x, p.y, 24, '#c08552', '☕');
    else if (p.type === 'paint') ringMarker(p.x, p.y, 30, '#ff006e', '$');
    else if (p.type === 'hospital') ringMarker(p.x, p.y, 24, '#ffffff', '+');
  }
  for (const z of G.zones) {
    if (z.done) continue;
    ctx.globalAlpha = 0.18; ctx.fillStyle = '#7b2cbf'; ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = '#c77dff'; ctx.lineWidth = 4; ctx.setLineDash([16, 10]); ctx.stroke(); ctx.setLineDash([]);
    if (z.prog > 0) { ctx.strokeStyle = '#80ed99'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * z.prog); ctx.stroke(); }
  }
  for (const t of G.tokens) {
    if (t.taken) continue;
    const sx = Math.abs(Math.cos(G.time * 3));
    ctx.fillStyle = '#ffd60a'; ctx.strokeStyle = '#a07d00'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(t.x, t.y, 13 * sx + 2, 13, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (sx > 0.5) { ctx.fillStyle = '#7a5c00'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('₹', t.x, t.y + 1); }
  }
  if (G.target) ringMarker(G.target.x, G.target.y, 40, G.target.color, null);
}

function drawVehicle(v) {
  const st = VT[v.type], L = st.l, Wd = st.w;
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; roundRect(ctx, -L / 2 + 3, -Wd / 2 + 4, L, Wd, 5); ctx.fill();
  const body = v.burnt ? '#2b2b2b' : v.color;
  if (st.two) {
    ctx.fillStyle = '#111'; ctx.fillRect(L / 2 - 9, -3, 8, 6); ctx.fillRect(-L / 2 + 1, -3, 8, 6);
    ctx.fillStyle = body; roundRect(ctx, -L / 2 + 5, -Wd / 2 + 2, L - 10, Wd - 4, 4); ctx.fill();
    ctx.fillStyle = '#ddd'; ctx.fillRect(L / 2 - 8, -Wd / 2, 2, Wd);
    const g = GANGS[v.gang];
    if (g && !v.burnt) { ctx.fillStyle = g.color; ctx.fillRect(-L / 2 - 2, -9, 13, 18); ctx.fillStyle = g.accent; ctx.fillRect(-L / 2 + 2, -9, 3, 18); }
    if (v.driver !== 'none' && !v.burnt) {
      ctx.fillStyle = v.driver === 'player' ? '#2874f0' : v.driver === 'police' ? '#b5a36a' : g ? g.color : '#6c757d';
      ctx.beginPath(); ctx.ellipse(-1, 0, 6, 9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = v.driver === 'player' ? '#ffe11b' : v.driver === 'reporter' ? '#e9ecef' : '#222';
      ctx.beginPath(); ctx.arc(1, 0, 5.5, 0, TAU); ctx.fill();
      if (v.driver === 'reporter') { ctx.fillStyle = '#111'; ctx.fillRect(5, -3, 5, 6); }
    }
  } else {
    ctx.fillStyle = body; roundRect(ctx, -L / 2, -Wd / 2, L, Wd, v.type === 'bus' ? 4 : 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (v.type === 'auto') {
      ctx.fillStyle = v.burnt ? '#222' : '#ffd60a'; roundRect(ctx, -L / 2 + 2, -Wd / 2 + 2, L * 0.62, Wd - 4, 6); ctx.fill();
      ctx.fillStyle = '#1b1b1b'; roundRect(ctx, -L / 2 + 4, -Wd / 2 + 4, L * 0.5, Wd - 8, 5); ctx.fill();
      ctx.fillStyle = '#a8dadc'; ctx.fillRect(L / 2 - 9, -Wd / 2 + 4, 4, Wd - 8);
    } else if (v.type === 'bus') {
      ctx.fillStyle = '#dee2e6'; ctx.fillRect(-L / 2 + 6, -Wd / 2 + 5, L - 16, Wd - 10);
      ctx.fillStyle = '#264653'; ctx.fillRect(L / 2 - 8, -Wd / 2 + 3, 5, Wd - 6);
      ctx.fillStyle = '#e76f51'; ctx.fillRect(-L / 2 + 6, -2, L - 16, 4);
    } else {
      ctx.fillStyle = 'rgba(20,30,45,0.85)';
      roundRect(ctx, L * 0.08, -Wd / 2 + 3, L * 0.2, Wd - 6, 3); ctx.fill();
      roundRect(ctx, -L * 0.36, -Wd / 2 + 4, L * 0.13, Wd - 8, 3); ctx.fill();
      ctx.fillStyle = shade(v.color.startsWith('#') ? v.color : '#888888', -0.12); ctx.fillRect(-L * 0.2, -Wd / 2 + 3, L * 0.26, Wd - 6);
      if (v.type === 'van') { ctx.fillStyle = '#2874f0'; ctx.fillRect(-L / 2 + 4, -Wd / 2 + 4, L * 0.55, Wd - 8); ctx.fillStyle = '#ffe11b'; ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('EKART', -L * 0.2, 0); }
      if (v.type === 'police') {
        const on = (v.sirenOn || (!v.kin && G.wanted > 0 && v.driver === 'police')) && Math.floor(G.time * 6 + v.sirenPh) % 2;
        ctx.fillStyle = on ? '#ff1e1e' : '#7a1010'; ctx.fillRect(-4, -Wd / 2 + 3, 6, Wd / 2 - 3);
        ctx.fillStyle = !on && (v.sirenOn || (!v.kin && G.wanted > 0)) ? '#1e6bff' : '#10307a'; ctx.fillRect(-4, 0, 6, Wd / 2 - 3);
        ctx.fillStyle = '#1d3557'; ctx.fillRect(-L / 2 + 2, -Wd / 2, L - 4, 3); ctx.fillRect(-L / 2 + 2, Wd / 2 - 3, L - 4, 3);
      }
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(L / 2 - 3, -Wd / 2 + 3, 3, 5); ctx.fillRect(L / 2 - 3, Wd / 2 - 8, 3, 5);
      ctx.fillStyle = v.input && v.input.thr < 0 ? '#ff2020' : '#9b1c1c'; ctx.fillRect(-L / 2, -Wd / 2 + 3, 3, 5); ctx.fillRect(-L / 2, Wd / 2 - 8, 3, 5);
    }
  }
  if (v === G.player.vehicle && G.mission && G.carrying) { ctx.fillStyle = '#ffe11b'; ctx.fillRect(-4, -4, 8, 8); }
  ctx.restore();
  if (v.hp < v.maxHp && !v.burnt && (v.driver === 'rival' || v.driver === 'reporter')) {
    ctx.fillStyle = '#000'; ctx.fillRect(v.x - 16, v.y - 26, 32, 4);
    ctx.fillStyle = '#e63946'; ctx.fillRect(v.x - 16, v.y - 26, 32 * v.hp / v.maxHp, 4);
  }
}

function drawPerson(x, y, ang, shirt, head, walkPh, opts) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(2, 3, 9, 10, 0, 0, TAU); ctx.fill();
  const sw = Math.sin(walkPh) * 6;
  ctx.fillStyle = '#2b2d42'; ctx.fillRect(sw - 3, -6, 6, 4); ctx.fillRect(-sw - 3, 2, 6, 4);
  if (opts.bag) { ctx.fillStyle = '#2874f0'; ctx.fillRect(-14, -7, 9, 14); ctx.fillStyle = '#ffe11b'; ctx.fillRect(-14, -1.5, 9, 3); }
  ctx.fillStyle = shirt; ctx.beginPath(); ctx.ellipse(0, 0, 6, 10, 0, 0, TAU); ctx.fill();
  if (opts.punch) { ctx.fillStyle = opts.skin; ctx.beginPath(); ctx.arc(14, 5, 3.5, 0, TAU); ctx.fill(); }
  if (opts.lathi) { ctx.strokeStyle = '#7f5539'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(2, 8); ctx.lineTo(16, 12); ctx.stroke(); }
  ctx.fillStyle = head; ctx.beginPath(); ctx.arc(1, 0, 5.5, 0, TAU); ctx.fill();
  if (opts.cap) { ctx.fillStyle = opts.cap; ctx.fillRect(4, -4, 4, 8); }
  ctx.restore();
}

function drawPed(p) {
  if (p.state === 'ko') {
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(0, 0, 12, 6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = p.kind === 'cop' ? '#5c4d1f' : '#222'; ctx.beginPath(); ctx.arc(12, 0, 5, 0, TAU); ctx.fill();
    ctx.restore();
    for (let i = 0; i < 3; i++) {
      const a = G.time * 4 + i * TAU / 3;
      ctx.fillStyle = '#ffd60a'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('★', p.x + Math.cos(a) * 12, p.y - 14 + Math.sin(a) * 4);
    }
    return;
  }
  const head = p.kind === 'cop' ? '#5c4d1f' : p.kind === 'rival' ? GANGS[p.gang].color : '#1b1b1b';
  drawPerson(p.x, p.y, p.angle, p.color, head, p.walkPh, { lathi: p.kind === 'cop', skin: p.skin });
}

function drawPlayer() {
  const P = G.player;
  if (P.inv > 0 && Math.floor(G.time * 20) % 2) return;
  drawPerson(P.x, P.y, P.angle, '#2874f0', '#ffe11b', P.walkPh, { bag: true, punch: P.punchAnim > 0, skin: '#c68642', cap: '#2874f0' });
}

function drawParcel(pr) {
  ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.spin);
  ctx.fillStyle = '#c69c6d'; ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = '#2874f0'; ctx.fillRect(-6, -1.5, 12, 3);
  ctx.restore();
}

function drawTrees(v) {
  for (const t of World.trees) {
    if (t.x < v.vx0 - 40 || t.x > v.vx1 + 40 || t.y < v.vy0 - 40 || t.y > v.vy1 + 40) continue;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(t.x + 5, t.y + 6, t.r, 0, TAU); ctx.fill();
    ctx.fillStyle = t.c; ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.5, 0, TAU); ctx.fill();
  }
}

function quad(ax, ay, bx, by, cx, cy, dx, dy, col) {
  ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.lineTo(dx, dy); ctx.closePath(); ctx.fill();
}

function drawBuildings(v) {
  for (const b of World.buildings) {
    if (b.x + b.w < v.vx0 - 150 || b.x > v.vx1 + 150 || b.y + b.h < v.vy0 - 150 || b.y > v.vy1 + 150) continue;
    if (!b.wallA) { b.wallA = shade(b.color, -0.3); b.wallB = shade(b.color, -0.45); b.roofEdge = shade(b.roof.startsWith('#') ? b.roof : '#999999', -0.25); }
    const k = b.H / 1400, ox = (b.x + b.w / 2 - G.cam.x) * k, oy = (b.y + b.h / 2 - G.cam.y) * k;
    const x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
    quad(x0, y0, x1, y0, x1 + ox, y0 + oy, x0 + ox, y0 + oy, b.wallB);
    quad(x1, y0, x1, y1, x1 + ox, y1 + oy, x1 + ox, y0 + oy, b.wallA);
    quad(x0, y1, x1, y1, x1 + ox, y1 + oy, x0 + ox, y1 + oy, b.wallB);
    quad(x0, y0, x0, y1, x0 + ox, y1 + oy, x0 + ox, y0 + oy, b.wallA);
    const rx = x0 + ox, ry = y0 + oy;
    ctx.fillStyle = b.roof; ctx.fillRect(rx, ry, b.w, b.h);
    ctx.strokeStyle = b.roofEdge; ctx.lineWidth = 4; ctx.strokeRect(rx + 2, ry + 2, b.w - 4, b.h - 4);
    for (const d of b.details) {
      if (d.kind === 'tank') { ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.arc(rx + d.x + d.s, ry + d.y + d.s, d.s, 0, TAU); ctx.fill(); ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(rx + d.x + d.s - 2, ry + d.y + d.s - 2, d.s * 0.4, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = '#adb5bd'; ctx.fillRect(rx + d.x, ry + d.y, d.s * 1.6, d.s); ctx.fillStyle = '#6c757d'; ctx.beginPath(); ctx.arc(rx + d.x + d.s * 0.8, ry + d.y + d.s / 2, d.s * 0.35, 0, TAU); ctx.fill(); }
    }
    if (b.label === '+') {
      ctx.fillStyle = '#e63946'; const cx = rx + b.w / 2, cy = ry + b.h / 2, s = Math.min(b.w, b.h) * 0.18;
      ctx.fillRect(cx - s, cy - s * 3, s * 2, s * 6); ctx.fillRect(cx - s * 3, cy - s, s * 6, s * 2);
    } else if (b.label) {
      if (b.label === 'FLIPKART HQ') {
        ctx.strokeStyle = '#ffe11b'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(rx + b.w - 50, ry + 50, 32, 0, TAU); ctx.stroke();
        ctx.fillStyle = '#ffe11b'; ctx.font = 'bold 34px Anton, Impact, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', rx + b.w - 50, ry + 52);
      }
      const fs = Math.min(b.h * 0.3, (b.w * 1.5) / b.label.length, 48);
      ctx.font = `${fs}px Anton, Impact, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = b.label === 'MINUTES' ? '#2874f0' : b.label === 'FLIPKART HQ' ? '#ffe11b' : '#fff';
      ctx.fillText(b.label, rx + b.w / 2, ry + b.h / 2 + (b.label === 'FLIPKART HQ' ? 20 : 0));
    }
  }
}

function drawParticles() {
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1) * (p.kind === 'smoke' ? 0.5 : 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawPopups() {
  for (const p of G.popups) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.font = 'bold 17px Rajdhani, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
}

function darkness() {
  const h = G.hour;
  if (h >= 7 && h <= 17.5) return 0;
  if (h > 17.5 && h < 20) return (h - 17.5) / 2.5 * 0.62;
  if (h >= 20 || h < 5) return 0.62;
  return 0.62 * (1 - (h - 5) / 2);
}
function drawNight() {
  const a = darkness();
  if (a <= 0.01) return;
  const z = G.cam.zoom, lw = lightC.width, lh = lightC.height, sc = lw / W;
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, lw, lh);
  lctx.fillStyle = `rgba(8,12,40,${a})`; lctx.fillRect(0, 0, lw, lh);
  lctx.globalCompositeOperation = 'destination-out';
  const light = (wx, wy, r, s) => {
    const p = worldToScreen(wx, wy), x = p.x * sc, y = p.y * sc, rr = r * z * sc;
    if (x < -rr || y < -rr || x > lw + rr || y > lh + rr) return;
    const g = lctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, `rgba(0,0,0,${s})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g; lctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  };
  for (const l of World.lamps) light(l.x, l.y, 150, 0.85);
  for (const v of G.vehicles) {
    if (v.burnt) continue;
    const L = VT[v.type].l / 2;
    light(v.x + Math.cos(v.angle) * (L + 55), v.y + Math.sin(v.angle) * (L + 55), 85, 0.9);
    if (v.type === 'police' && (v.sirenOn || (!v.kin && G.wanted > 0))) light(v.x, v.y, 70, 0.6);
  }
  for (const p of G.particles) if (p.kind === 'fire') light(p.x, p.y, 60, 0.4);
  const P = playerPos(); light(P.x, P.y, 120, 0.7);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.drawImage(lightC, 0, 0, W, H);
}

// ---------------- title screen ----------------
function setupTitle() {
  const save = loadSave();
  const cont = document.getElementById('btnContinue');
  if (save) { cont.classList.remove('hidden'); cont.textContent = `Continue (Mission ${Math.min(save.story + 1, STORY.length)}/${STORY.length} · ${fmtMoney(save.money)})`; }
  cont.onclick = () => startPlay(false);
  document.getElementById('btnNew').onclick = () => startPlay(true);
  document.querySelectorAll('#phone .tabs button').forEach(b => b.onclick = () => phoneTab(b.dataset.tab));
  document.getElementById('phoneClose').onclick = closeOverlays;
  document.getElementById('mapClose').onclick = closeOverlays;
}

// ---------------- main loop ----------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  try {
    if (G.state === 'play') {
      handleGlobalKeys();
      if (!G.paused) { update(dt); updateCamera(dt); }
    } else if (G.player) {
      // title screen: slow cinematic pan over the city
      G.time += dt;
      G.cam.x += dt * 40; G.cam.y += dt * 18;
      if (G.cam.x > (MW - 10) * T) G.cam.x = 10 * T;
      if (G.cam.y > (MH - 10) * T) G.cam.y = 10 * T;
      G.cam.zoom = 0.6;
      updateVehicles(dt); vehicleCollisions();
      G.player.x = G.cam.x; G.player.y = G.cam.y;
      maintainPopulation(dt);
    }
    Sound.update();
    render();
  } catch (err) {
    console.error(err);
  }
  Input.pressed = {}; Input.mouse.clicked = false;
  Input.touch.enter = Input.touch.throw = Input.touch.interact = Input.touch.horn = Input.touch.actionTap = false;
  requestAnimationFrame(frame);
}

function boot() {
  resize();
  addEventListener('resize', () => { resize(); if (!document.getElementById('mapScreen').classList.contains('hidden')) drawFullMap(); });
  genWorld();
  newGame(null);
  G.state = 'title';
  G.player.vehicle = null;
  setupTitle();
  setupTouch();
  refreshTicker();
  requestAnimationFrame(frame);
}
boot();
