'use strict';
// ---------- vehicles, people, police, physics ----------
const VT = {
  scooter: { name: 'Scooter', w: 14, l: 30, maxSpd: 340, acc: 470, turn: 3.4, grip: 9, hp: 70, mass: 1.2, two: true, cruise: 165 },
  bike:    { name: 'Thumper Bike', w: 14, l: 34, maxSpd: 410, acc: 520, turn: 3.1, grip: 8, hp: 80, mass: 1.6, two: true, cruise: 180 },
  auto:    { name: 'Auto Rickshaw', w: 24, l: 34, maxSpd: 250, acc: 300, turn: 2.9, grip: 7, hp: 110, mass: 3, cruise: 125 },
  car:     { name: 'Hatchback', w: 24, l: 44, maxSpd: 390, acc: 360, turn: 2.5, grip: 6.5, hp: 150, mass: 5, cruise: 160 },
  sedan:   { name: 'Sedan', w: 26, l: 50, maxSpd: 430, acc: 380, turn: 2.3, grip: 6, hp: 170, mass: 6, cruise: 170 },
  van:     { name: 'Ekart Van', w: 30, l: 60, maxSpd: 310, acc: 260, turn: 2.0, grip: 6, hp: 240, mass: 9, cruise: 140 },
  police:  { name: 'Police Jeep', w: 28, l: 50, maxSpd: 445, acc: 470, turn: 2.6, grip: 7, hp: 230, mass: 7, cruise: 150 },
  bus:     { name: 'BMTC Bus', w: 34, l: 92, maxSpd: 230, acc: 170, turn: 1.5, grip: 6, hp: 420, mass: 22, cruise: 110 },
};
const CAR_COLORS = ['#e63946', '#f1faee', '#a8dadc', '#457b9d', '#1d3557', '#ffb703', '#8ecae6', '#6a994e', '#bc6c25', '#d4d4d4', '#2b2d42', '#ef476f', '#118ab2'];
const SHIRTS = ['#e76f51', '#2a9d8f', '#e9c46a', '#f4a261', '#264653', '#8338ec', '#ff006e', '#3a86ff', '#fb5607', '#adb5bd', '#ffffff', '#6d597a'];
const SKINS = ['#8d5524', '#c68642', '#e0ac69', '#a1665e', '#6b4226'];

let NEXT_ID = 1;

function makeVehicle(type, x, y, angle, o = {}) {
  const st = VT[type];
  return {
    id: NEXT_ID++, isVehicle: true, type, x, y, angle, vx: 0, vy: 0,
    hp: st.hp, maxHp: st.hp, driver: o.driver || 'none', ai: o.ai || null,
    color: o.color || st.color || pick(CAR_COLORS), gang: o.gang || null,
    kin: !!o.kin, input: { thr: 0, steer: 0, hb: false }, fire: 0, burnt: false,
    keep: !!o.keep, touchCd: 0, copsOut: false, sirenPh: Math.random() * 6, label: o.label || null,
  };
}

function vCircles(v) {
  const st = VT[v.type], r = st.w * 0.55, half = st.l / 2 - r;
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle), n = st.l > 70 ? 3 : 2, out = [];
  for (let i = 0; i < n; i++) {
    const t = -half + (2 * half) * i / (n - 1);
    out.push({ x: v.x + fx * t, y: v.y + fy * t, r });
  }
  return out;
}
const vSpeed = v => Math.hypot(v.vx, v.vy);
const fwdSpeed = v => v.vx * Math.cos(v.angle) + v.vy * Math.sin(v.angle);

// circle vs solid tiles; returns pushed-out position and the average normal
function collideCircle(x, y, r) {
  let px = x, py = y, hit = false, nx = 0, ny = 0;
  for (let iter = 0; iter < 2; iter++) {
    const x0 = Math.floor((px - r) / T), x1 = Math.floor((px + r) / T);
    const y0 = Math.floor((py - r) / T), y1 = Math.floor((py + r) / T);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!solidTile(tileAt(tx, ty))) continue;
      const cx = clamp(px, tx * T, tx * T + T), cy = clamp(py, ty * T, ty * T + T);
      const dx = px - cx, dy = py - cy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      let ux, uy, push;
      if (d2 < 1e-6) {
        const l = px - tx * T, rt = tx * T + T - px, u = py - ty * T, dn = ty * T + T - py;
        const m = Math.min(l, rt, u, dn);
        if (m === l) { ux = -1; uy = 0; push = l + r; } else if (m === rt) { ux = 1; uy = 0; push = rt + r; }
        else if (m === u) { ux = 0; uy = -1; push = u + r; } else { ux = 0; uy = 1; push = dn + r; }
      } else { const d = Math.sqrt(d2); ux = dx / d; uy = dy / d; push = r - d; }
      px += ux * push; py += uy * push; nx += ux; ny += uy; hit = true;
    }
  }
  const nl = Math.hypot(nx, ny) || 1;
  return { x: px, y: py, hit, nx: nx / nl, ny: ny / nl };
}

// ---------- vehicle physics ----------
function physVehicle(v, dt) {
  const st = VT[v.type];
  const inp = (v.burnt || v.hp <= 0) ? { thr: 0, steer: 0, hb: true } : v.input;
  const fx = Math.cos(v.angle), fy = Math.sin(v.angle);
  let vf = v.vx * fx + v.vy * fy, vl = -v.vx * fy + v.vy * fx;
  if (inp.thr > 0) vf += st.acc * inp.thr * dt * (vf < 0 ? 2.5 : 1);
  else if (inp.thr < 0) vf += (vf > 10 ? st.acc * 1.8 : st.acc * 0.6) * inp.thr * dt;
  else { const f = Math.min(Math.abs(vf), 140 * dt); vf -= Math.sign(vf) * f; }
  if (inp.hb) { const f = Math.min(Math.abs(vf), 260 * dt); vf -= Math.sign(vf) * f; }
  const dmg = v.hp < v.maxHp * 0.25 ? 0.7 : 1;
  const maxS = st.maxSpd * dmg * (v.boost || 1);
  vf = clamp(vf, -maxS * 0.35, maxS);
  v.angle += inp.steer * st.turn * clamp(vf / 120, -1, 1) * dt * (inp.hb ? 1.4 : 1);
  vl *= Math.max(0, 1 - (inp.hb ? 1.3 : st.grip) * dt);
  const nfx = Math.cos(v.angle), nfy = Math.sin(v.angle);
  v.vx = nfx * vf - nfy * vl;
  v.vy = nfy * vf + nfx * vl;
  if (Math.abs(vl) > 110 && !st.two && Math.random() < 0.6) addSkid(v);
  moveVehicle(v, dt);
}

function moveVehicle(v, dt) {
  const steps = Math.max(1, Math.ceil(vSpeed(v) * dt / 8)), sdt = dt / steps;
  for (let s = 0; s < steps; s++) {
    v.x += v.vx * sdt; v.y += v.vy * sdt;
    let hx = 0, hy = 0, hit = false;
    for (const c of vCircles(v)) {
      const r = collideCircle(c.x, c.y, c.r);
      if (r.hit) { v.x += r.x - c.x; v.y += r.y - c.y; hx += r.nx; hy += r.ny; hit = true; }
    }
    if (hit) {
      const l = Math.hypot(hx, hy) || 1, nx = hx / l, ny = hy / l, vn = v.vx * nx + v.vy * ny;
      if (vn < 0) {
        v.vx -= 1.35 * vn * nx; v.vy -= 1.35 * vn * ny; v.vx *= 0.85; v.vy *= 0.85;
        vehicleImpact(v, -vn);
      }
    }
  }
}

function vehicleImpact(v, force, other) {
  if (force < 110) return;
  damageVehicle(v, (force - 110) * 0.13, other && other.driver === 'player');
  for (let i = 0; i < 6; i++) addParticle(v.x, v.y, rand(-150, 150), rand(-150, 150), 0.35, 3, '#ffd166', 'spark');
  if (v.driver === 'player') { G.shake = Math.min(14, G.shake + force / 40); if (force > 200) G.stats.crashes++; Sound.crash(force); }
}

function damageVehicle(v, amt, byPlayer) {
  if (v.burnt || amt <= 0) return;
  v.hp -= amt;
  if (byPlayer && v.driver === 'police') crime(1, 'Damaging a police vehicle');
  if (v.hp <= 0) {
    v.hp = 0;
    if (VT[v.type].two) wreckBike(v);
    else if (!v.fire) v.fire = 4;
  }
}

function wreckBike(v) {
  v.burnt = true;
  ejectDriver(v, true);
  for (let i = 0; i < 10; i++) addParticle(v.x, v.y, rand(-80, 80), rand(-80, 80), 0.8, 6, '#999', 'smoke');
}

function ejectDriver(v, ko) {
  if (v.driver === 'player') {
    playerExit(true);
    G.player.hp -= ko ? 12 : 0;
  } else if (v.driver !== 'none') {
    const kind = v.driver === 'police' ? 'cop' : v.driver === 'rival' ? 'rival' : 'civ';
    if (v.driver === 'reporter') { v.driver = 'none'; return; }
    const p = makePed(kind, v.x + rand(-20, 20), v.y + rand(-20, 20), { gang: v.gang });
    if (ko) knockPed(p, v.vx, v.vy, kind === 'rival' ? 30 : 6); else { p.state = 'flee'; p.t = 6; p.threatX = G.player.x; p.threatY = G.player.y; }
    G.peds.push(p);
    v.driver = 'none';
  }
}

function explodeVehicle(v) {
  v.burnt = true; v.fire = 0;
  Sound.explode();
  G.shake = Math.min(20, G.shake + 14);
  for (let i = 0; i < 40; i++) addParticle(v.x, v.y, rand(-260, 260), rand(-260, 260), rand(0.4, 1.2), rand(6, 16), pick(['#ff9f1c', '#ffbf69', '#e63946', '#555']), i < 25 ? 'fire' : 'smoke');
  if (v.driver === 'player') { playerExit(true); G.player.hp -= 60; }
  else ejectDriver(v, true);
  for (const o of G.vehicles) if (o !== v && !o.burnt && dist(o.x, o.y, v.x, v.y) < 110) {
    if (o.kin) makeDynamic(o);
    damageVehicle(o, 45);
    const a = Math.atan2(o.y - v.y, o.x - v.x); o.vx += Math.cos(a) * 200; o.vy += Math.sin(a) * 200;
  }
  for (const p of G.peds) if (p.state !== 'ko' && dist(p.x, p.y, v.x, v.y) < 110) knockPed(p, p.x - v.x, p.y - v.y, 8);
  if (!G.player.vehicle && dist(G.player.x, G.player.y, v.x, v.y) < 110) G.player.hp -= 35;
}

function makeDynamic(v) {
  if (!v.kin) return;
  const d = DIRS[v.ai.dir];
  v.vx = d.dx * v.ai.speed; v.vy = d.dy * v.ai.speed; v.kin = false;
  if (v.driver === 'traffic') { v.driver = 'npc'; v.ai = { mode: 'stalled' }; }
  else if (v.driver === 'police') v.ai = { mode: 'chase', stuck: 0, rev: 0 };
}

// ---------- traffic (kinematic, lane-following, drives on the left) ----------
function spawnTrafficAt(tx, ty, forceType) {
  const dir = laneDir(tx, ty);
  if (dir < 0) return null;
  const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
  for (const o of G.vehicles) if (dist2(o.x, o.y, x, y) < 90 * 90) return null;
  const r = Math.random();
  const type = forceType || (r < 0.28 ? 'car' : r < 0.4 ? 'sedan' : r < 0.6 ? 'auto' : r < 0.72 ? 'scooter' : r < 0.8 ? 'bike' : r < 0.86 ? 'van' : r < 0.91 ? 'bus' : 'police');
  const o = { kin: true, driver: type === 'police' ? 'police' : 'traffic', ai: { mode: 'lane', dir, speed: 0, cruise: VT[type].cruise + rand(-20, 25), lastInter: '', wait: 0 } };
  if (type === 'auto') o.color = '#1f8f3a';
  if (type === 'van') o.color = '#ffffff';
  if (type === 'bus') o.color = '#2a9d8f';
  if (type === 'police') o.color = '#f8f9fa';
  const v = makeVehicle(type, x, y, DIRS[dir].ang, o);
  v.ai.speed = v.ai.cruise * 0.7;
  G.vehicles.push(v);
  return v;
}

function updateTrafficCar(v, dt) {
  const ai = v.ai, d = DIRS[ai.dir];
  let target = ai.cruise;
  const look = 70 + ai.speed * 0.45;
  let ahead = 1e9;
  for (const o of G.vehicles) {
    if (o === v) continue;
    const rx = o.x - v.x, ry = o.y - v.y;
    if (rx * rx + ry * ry > 220 * 220) continue;
    const along = rx * d.dx + ry * d.dy, lat = Math.abs(rx * d.dy - ry * d.dx);
    const need = (VT[v.type].l + VT[o.type].l) / 2 + 8;
    if (along > 0 && lat < 22) ahead = Math.min(ahead, along - need);
  }
  const P = G.player;
  if (!P.vehicle) {
    const rx = P.x - v.x, ry = P.y - v.y, along = rx * d.dx + ry * d.dy, lat = Math.abs(rx * d.dy - ry * d.dx);
    if (along > 0 && lat < 22) ahead = Math.min(ahead, along - VT[v.type].l / 2 - 14);
  }
  for (const p of G.peds) {
    if (p.state === 'ko') continue;
    const rx = p.x - v.x, ry = p.y - v.y;
    if (Math.abs(rx) > 160 || Math.abs(ry) > 160) continue;
    const along = rx * d.dx + ry * d.dy, lat = Math.abs(rx * d.dy - ry * d.dx);
    if (along > 0 && lat < 20) ahead = Math.min(ahead, along - VT[v.type].l / 2 - 12);
  }
  // yield at intersections when someone is already crossing
  const tx = Math.floor(v.x / T), ty = Math.floor(v.y / T);
  const nx = tx + d.dx * 2, ny = ty + d.dy * 2;
  if (!isIntersection(tx, ty) && isIntersection(nx, ny) && ai.wait < 4) {
    const ix = Math.floor(nx / BLOCK) * BLOCK, iy = Math.floor(ny / BLOCK) * BLOCK;
    for (const o of G.vehicles) {
      if (o === v || !o.kin) continue;
      const otx = Math.floor(o.x / T), oty = Math.floor(o.y / T);
      if (otx >= ix && otx <= ix + 1 && oty >= iy && oty <= iy + 1 && o.ai.dir !== ai.dir) {
        const dd = Math.abs((o.x - v.x) * d.dx + (o.y - v.y) * d.dy);
        if (dd < 2.2 * T) { ahead = Math.min(ahead, dd - 1.4 * T); ai.wait += dt; }
      }
    }
  } else if (isIntersection(tx, ty)) ai.wait = 0;
  if (ahead < 1e8) target = Math.min(target, Math.max(0, ahead * 2.2));
  if (ahead < 30 && P.vehicle === null && Math.random() < dt * 0.6) honk(v);
  ai.speed += clamp(target - ai.speed, -600 * dt, 200 * dt);
  const cx = (tx + 0.5) * T, cy = (ty + 0.5) * T;
  const before = (cx - v.x) * d.dx + (cy - v.y) * d.dy;
  v.x += d.dx * ai.speed * dt; v.y += d.dy * ai.speed * dt;
  const after = (cx - v.x) * d.dx + (cy - v.y) * d.dy;
  if (before >= 0 && after < 0) trafficAtCenter(v, tx, ty);
  v.angle += angDiff(v.angle, DIRS[ai.dir].ang) * Math.min(1, dt * 10);
  const nd = DIRS[ai.dir];
  v.vx = nd.dx * ai.speed; v.vy = nd.dy * ai.speed;
}

function trafficAtCenter(v, tx, ty) {
  const ai = v.ai, d = DIRS[ai.dir];
  const canStraight = tileAt(tx + d.dx, ty + d.dy) === TL.ROAD;
  if (isIntersection(tx, ty)) {
    const vert = ai.dir === 0 || ai.dir === 2;
    const pd = vert ? (ty % BLOCK === 0 ? 1 : 3) : (tx % BLOCK === 0 ? 0 : 2);
    const canTurn = tileAt(tx + DIRS[pd].dx, ty + DIRS[pd].dy) === TL.ROAD;
    const key = Math.floor(tx / BLOCK) + ',' + Math.floor(ty / BLOCK);
    if (canTurn && (!canStraight || (ai.lastInter !== key && Math.random() < 0.35))) {
      ai.dir = pd; v.x = (tx + 0.5) * T; v.y = (ty + 0.5) * T;
    }
    ai.lastInter = key;
  } else if (!canStraight) {
    ai.dir = (ai.dir + 2) % 4;
    v.x = (tx + 0.5) * T; v.y = (ty + 0.5) * T;
  }
}

// ---------- AI drivers with physics (police / rivals / reporters) ----------
function aiSteer(v, tx, ty, dt, aggressive) {
  const ai = v.ai;
  const desired = Math.atan2(ty - v.y, tx - v.x), da = angDiff(v.angle, desired);
  let steer = clamp(da * 2.6, -1, 1), thr = 1, hb = false;
  const spd = fwdSpeed(v);
  if (Math.abs(da) > 0.7 && spd > 220) thr = 0;
  if (Math.abs(da) > 1.3 && spd > 140) { hb = aggressive; thr = -0.4; }
  if (Math.abs(da) > 2.2 && spd < 60) { thr = -0.8; steer = -steer; }
  if (spd < 25 && thr > 0) ai.stuck = (ai.stuck || 0) + dt; else ai.stuck = Math.max(0, (ai.stuck || 0) - dt);
  if (ai.stuck > 1.1) { ai.rev = 0.9; ai.stuck = 0; }
  if (ai.rev > 0) { ai.rev -= dt; thr = -1; steer = -clamp(da * 3, -1, 1); }
  v.input.thr = thr; v.input.steer = steer; v.input.hb = hb;
}

function updateChaser(v, dt) {
  if (v.burnt || v.hp <= 0 || v.driver === 'none') { v.input.thr = 0; v.input.steer = 0; return; }
  const P = playerPos();
  const ai = v.ai;
  let tx = P.x, ty = P.y;
  if (ai.mode === 'flee' && ai.field) {
    const f = flowStep(v.x, v.y, ai.field, 3);
    if (f) { tx = f.x; ty = f.y; }
  } else if (ai.mode === 'goto' && ai.field) {
    const f = flowStep(v.x, v.y, ai.field, 3);
    if (f) { tx = f.x; ty = f.y; }
  } else {
    const d = dist(v.x, v.y, P.x, P.y);
    if (d < 260 && lineOfSight(v.x, v.y, P.x, P.y)) { tx = P.x + P.vx * 0.25; ty = P.y + P.vy * 0.25; }
    else { const f = flowStep(v.x, v.y, G.flow, 3); if (f) { tx = f.x; ty = f.y; } }
    // cops jump out when the player is on foot nearby
    if (v.driver === 'police' && !v.copsOut && d < 170 && (!G.player.vehicle || vSpeed(G.player.vehicle) < 60) && vSpeed(v) < 90 && G.wanted > 0) {
      v.copsOut = true;
      const n = G.wanted >= 3 ? 2 : 1;
      for (let i = 0; i < n; i++) G.peds.push(makePed('cop', v.x + rand(-24, 24), v.y + rand(-24, 24)));
      v.driver = 'none';
      v.input.thr = 0;
      return;
    }
  }
  aiSteer(v, tx, ty, dt, v.driver === 'police');
}

// ---------- people ----------
function makePed(kind, x, y, o = {}) {
  const gang = o.gang || null;
  return {
    id: NEXT_ID++, isPed: true, kind, x, y, vx: 0, vy: 0, angle: rand(TAU), r: 9,
    state: kind === 'civ' ? 'walk' : 'chase', t: rand(1, 4), dir: randInt(0, 3), spd: rand(38, 55),
    color: kind === 'cop' ? '#b5a36a' : kind === 'rival' && gang ? GANGS[gang].color : pick(SHIRTS),
    skin: pick(SKINS), ko: 0, keep: !!o.keep, gang, atkCd: 0, walkPh: rand(TAU), hp: kind === 'rival' ? 2 : 1,
  };
}

function knockPed(p, vx, vy, koTime) {
  if (p.state === 'ko') return;
  p.hp -= 1;
  const l = Math.hypot(vx, vy) || 1;
  const s = Math.min(320, l * 0.7 + 80);
  p.vx = vx / l * s; p.vy = vy / l * s;
  if (p.kind === 'rival' && p.hp > 0) { p.stun = 0.8; return; }
  p.state = 'ko'; p.ko = koTime || rand(4, 7);
  addPopup(p.x, p.y - 14, 'KO!', '#ffd166');
  Sound.punch();
}

function updatePed(p, dt) {
  p.atkCd = Math.max(0, p.atkCd - dt);
  if (p.state === 'ko') {
    p.ko -= dt;
    p.vx *= Math.max(0, 1 - 5 * dt); p.vy *= Math.max(0, 1 - 5 * dt);
    movePed(p, dt, true);
    if (p.ko <= 0) {
      if (p.kind === 'rival') { p.dead = true; return; }
      p.state = p.kind === 'cop' ? 'chase' : 'flee'; p.t = 5; p.threatX = G.player.x; p.threatY = G.player.y; p.hp = 1;
    }
    return;
  }
  if (p.stun > 0) { p.stun -= dt; p.vx *= 0.9; p.vy *= 0.9; movePed(p, dt, true); return; }
  const P = G.player;
  let mx = 0, my = 0, spd = p.spd, allowRoad = false;
  if (p.kind === 'cop') {
    if (G.wanted > 0) {
      const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy) || 1;
      mx = dx / d; my = dy / d; spd = 175; allowRoad = true;
      if (d < 26) {
        spd = 0;
        if (p.atkCd <= 0) { p.atkCd = 0.9; hurtPlayer(G.player.vehicle ? 0 : 6, 'lathi'); Sound.punch(); addPopup(P.x, P.y - 20, 'LATHI!', '#ff595e'); }
        if (!P.vehicle) G.bustT += dt;
      }
    } else { p.kind = 'civ'; p.state = 'walk'; p.color = '#b5a36a'; }
  } else if (p.kind === 'rival') {
    const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < 420) {
      mx = dx / d; my = dy / d; spd = 150; allowRoad = true;
      if (d < 24) {
        spd = 0;
        if (p.atkCd <= 0) { p.atkCd = 1.1; hurtPlayer(P.vehicle ? 2 : 7, 'rival'); Sound.punch(); }
      }
    } else { mx = Math.cos(p.angle) * 0.3; my = Math.sin(p.angle) * 0.3; }
  } else if (p.state === 'flee') {
    const dx = p.x - (p.threatX ?? P.x), dy = p.y - (p.threatY ?? P.y), d = Math.hypot(dx, dy) || 1;
    mx = dx / d; my = dy / d; spd = 140; allowRoad = true;
    p.t -= dt; if (p.t <= 0) p.state = 'walk';
  } else {
    p.t -= dt;
    const d = DIRS[p.dir];
    const ahead = tileAtPx(p.x + d.dx * 16, p.y + d.dy * 16);
    if (p.t <= 0 || !walkableTile(ahead)) {
      const opts = [0, 1, 2, 3].filter(i => walkableTile(tileAtPx(p.x + DIRS[i].dx * 18, p.y + DIRS[i].dy * 18)));
      p.dir = opts.length ? pick(opts) : (p.dir + 2) % 4;
      p.t = rand(2, 6);
    }
    mx = DIRS[p.dir].dx; my = DIRS[p.dir].dy;
  }
  p.vx = mx * spd; p.vy = my * spd;
  if (mx || my) { p.angle = Math.atan2(my, mx); p.walkPh += dt * spd * 0.12; }
  movePed(p, dt, allowRoad);
}

function movePed(p, dt, allowRoad) {
  const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
  if (!allowRoad && tileAtPx(nx, ny) === TL.ROAD && tileAtPx(p.x, p.y) !== TL.ROAD) { p.t = 0; return; }
  const r = collideCircle(nx, ny, p.r);
  p.x = r.x; p.y = r.y;
}

// ---------- the player ----------
function playerPos() {
  const P = G.player;
  if (P.vehicle) return { x: P.vehicle.x, y: P.vehicle.y, vx: P.vehicle.vx, vy: P.vehicle.vy };
  return { x: P.x, y: P.y, vx: P.vx, vy: P.vy };
}

function hurtPlayer(amt, why) {
  if (G.overlay || amt <= 0) return;
  G.player.hp -= amt;
  G.hurtFlash = 0.35;
}

function playerEnterNearest() {
  const P = G.player;
  let best = null, bd = 1e9;
  for (const v of G.vehicles) {
    if (v.burnt) continue;
    const d = dist(P.x, P.y, v.x, v.y) - VT[v.type].l / 2;
    if (d < 38 && d < bd) { bd = d; best = v; }
  }
  if (!best) return false;
  const v = best;
  if (v.kin) makeDynamic(v);
  if (v.driver !== 'none' && v.driver !== 'player') {
    const wasCop = v.driver === 'police';
    if (v.driver === 'reporter' || v.driver === 'rival') { ejectDriver(v, true); }
    else ejectDriver(v, false);
    if (!v.mine) crime(wasCop ? 3 : 1, wasCop ? 'Stealing a police jeep' : 'Carjacking', !wasCop);
    G.stats.jacked++;
  }
  v.driver = 'player'; v.ai = null; v.keep = true;
  if (P.lastVehicle && P.lastVehicle !== v) P.lastVehicle.keep = !!P.lastVehicle.missionKeep;
  P.vehicle = v; P.lastVehicle = v;
  Sound.door();
  Tutorial.event('enter');
  if (v.type === 'police') addPopup(v.x, v.y - 30, 'Siren: H', '#a8dadc');
  return true;
}

function playerExit(force) {
  const P = G.player, v = P.vehicle;
  if (!v) return;
  if (!force && vSpeed(v) > 140) { addPopup(v.x, v.y - 30, 'Slow down to get off!', '#fff'); return; }
  const side = [Math.PI / 2, -Math.PI / 2, Math.PI, 0];
  let placed = false;
  for (const s of side) {
    const a = v.angle + s, off = VT[v.type].w / 2 + 16 + (s === Math.PI || s === 0 ? VT[v.type].l / 2 - VT[v.type].w / 2 : 0);
    const x = v.x + Math.cos(a) * off, y = v.y + Math.sin(a) * off;
    if (!solidTile(tileAtPx(x, y))) { P.x = x; P.y = y; placed = true; break; }
  }
  if (!placed) { P.x = v.x; P.y = v.y; }
  v.driver = 'none'; v.input = { thr: 0, steer: 0, hb: true };
  P.vehicle = null; P.vx = 0; P.vy = 0;
  Sound.door();
  Tutorial.event('exit');
}

function updatePlayer(dt) {
  const P = G.player;
  P.punchCd = Math.max(0, P.punchCd - dt);
  P.throwCd = Math.max(0, P.throwCd - dt);
  const mv = moveInput();
  if (G.overlay) { if (P.vehicle) P.vehicle.input = { thr: 0, steer: 0, hb: true }; return; }

  if (wasPressed('f') || wasPressed('enter') || Input.touch.enter) {
    if (P.vehicle) playerExit(false); else if (!playerEnterNearest()) addPopup(P.x, P.y - 24, 'No vehicle nearby', '#ccc');
  }
  if (wasPressed('h') || Input.touch.horn) { if (P.vehicle) { honk(P.vehicle, true); if (P.vehicle.type === 'police') P.vehicle.sirenOn = !P.vehicle.sirenOn; } }

  if (P.vehicle) {
    const v = P.vehicle;
    const thr = clamp((key('w') || key('arrowup') ? 1 : 0) - (key('s') || key('arrowdown') ? 1 : 0) - Input.joy.y * (Input.joy.active ? 1 : 0), -1, 1);
    const steer = clamp((key('d') || key('arrowright') ? 1 : 0) - (key('a') || key('arrowleft') ? 1 : 0) + (Input.joy.active ? Input.joy.x : 0), -1, 1);
    const hb = key(' ') || Input.touch.action;
    v.input.thr = thr; v.input.steer = steer; v.input.hb = !!hb;
    if (hb && vSpeed(v) > 150) Tutorial.event('drift');
    P.x = v.x; P.y = v.y; P.vx = v.vx; P.vy = v.vy; P.angle = v.angle;
    G.stats.distance += vSpeed(v) * dt / T;
    return;
  }
  // on foot
  const sprint = (key('shift') || Input.touch.sprint) && P.stamina > 0.05;
  const spd = sprint ? 225 : 130;
  let mx = mv.x, my = mv.y;
  const ml = Math.hypot(mx, my);
  if (ml > 1) { mx /= ml; my /= ml; }
  P.vx = mx * spd; P.vy = my * spd;
  if (ml > 0.1) {
    P.angle = Math.atan2(my, mx); P.walkPh += dt * spd * 0.12;
    Tutorial.event('walk', spd * ml * dt);
    if (sprint) { P.stamina = Math.max(0, P.stamina - dt * 0.22); Tutorial.event('sprint', dt); }
  }
  if (!sprint || ml < 0.1) P.stamina = Math.min(1, P.stamina + dt * 0.15);
  const r = collideCircle(P.x + P.vx * dt, P.y + P.vy * dt, 10);
  P.x = r.x; P.y = r.y;
  if (wasPressed(' ') || Input.touch.actionTap) playerPunch();
  if ((wasPressed('q') || Input.mouse.clicked || Input.touch.throw) && P.throwCd <= 0) {
    let a = P.angle;
    if (Input.mouse.clicked) { const w = screenToWorld(Input.mouse.x, Input.mouse.y); a = Math.atan2(w.y - P.y, w.x - P.x); }
    throwParcel(a);
  }
}

function playerPunch() {
  const P = G.player;
  if (P.punchCd > 0) return;
  P.punchCd = 0.45; P.punchAnim = 0.2;
  Sound.whoosh();
  const fx = P.x + Math.cos(P.angle) * 18, fy = P.y + Math.sin(P.angle) * 18;
  for (const p of G.peds) {
    if (p.state === 'ko' || dist(p.x, p.y, fx, fy) > 24) continue;
    knockPed(p, p.x - P.x, p.y - P.y, p.kind === 'cop' ? 3 : 5);
    if (p.kind === 'cop') crime(2, 'Assaulting an officer');
    else if (p.kind === 'civ') { crime(1, 'Assault', true); scarePeds(p.x, p.y, 200); }
    if (G.mission && G.mission.def.onKO) G.mission.def.onKO(G.mission, p);
  }
  for (const v of G.vehicles) {
    if (v.burnt) continue;
    if (vCircles(v).some(c => dist(c.x, c.y, fx, fy) < c.r + 8)) {
      damageVehicle(v, 4, true);
      if (v.driver === 'rival' && VT[v.type].two) { damageVehicle(v, 30, true); }
    }
  }
}

function throwParcel(a) {
  const P = G.player;
  if (P.parcels <= 0) { addPopup(P.x, P.y - 24, 'Out of parcels! Refill at a Minutes store', '#ffd166'); P.throwCd = 0.6; return; }
  P.parcels--; P.throwCd = 0.35;
  G.projectiles.push({ x: P.x + Math.cos(a) * 14, y: P.y + Math.sin(a) * 14, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, life: 0.9, spin: 0 });
  Sound.whoosh();
  Tutorial.event('throw');
}

function updateProjectiles(dt) {
  for (const pr of G.projectiles) {
    pr.life -= dt; pr.spin += dt * 12;
    pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (tileAtPx(pr.x, pr.y) === TL.BUILD) { pr.life = 0; splat(pr.x, pr.y); continue; }
    for (const p of G.peds) {
      if (p.state === 'ko' || dist(p.x, p.y, pr.x, pr.y) > 14) continue;
      knockPed(p, pr.vx, pr.vy, p.kind === 'cop' ? 3 : 4);
      if (p.kind === 'cop') crime(2, 'Parcel-bombing a cop');
      else if (p.kind === 'civ') { crime(1, 'Hitting a pedestrian with a parcel', true); scarePeds(p.x, p.y, 200); }
      if (G.mission && G.mission.def.onKO) G.mission.def.onKO(G.mission, p);
      pr.life = 0; splat(pr.x, pr.y); break;
    }
    if (pr.life <= 0) continue;
    for (const v of G.vehicles) {
      if (v.burnt || v.driver === 'player') continue;
      if (vCircles(v).some(c => dist(c.x, c.y, pr.x, pr.y) < c.r + 5)) {
        damageVehicle(v, v.driver === 'rival' || v.driver === 'reporter' ? 26 : 8, true);
        pr.life = 0; splat(pr.x, pr.y); break;
      }
    }
  }
  G.projectiles = G.projectiles.filter(p => p.life > 0);
}

function splat(x, y) {
  for (let i = 0; i < 6; i++) addParticle(x, y, rand(-90, 90), rand(-90, 90), 0.5, 4, pick(['#c69c6d', '#ffe11b', '#2874f0']), 'spark');
}

function scarePeds(x, y, r) {
  for (const p of G.peds) if (p.kind === 'civ' && p.state !== 'ko' && dist(p.x, p.y, x, y) < r) { p.state = 'flee'; p.t = rand(3, 6); p.threatX = x; p.threatY = y; }
}

function honk(v, isPlayer) {
  if (isPlayer) { Sound.horn(); scarePeds(v.x, v.y, 120); }
  else if (dist(v.x, v.y, G.player.x, G.player.y) < 400 && Math.random() < 0.5) Sound.horn(0.25);
}

// ---------- collisions between bodies ----------
function vehicleCollisions() {
  const vs = G.vehicles;
  for (let i = 0; i < vs.length; i++) {
    const a = vs[i];
    for (let j = i + 1; j < vs.length; j++) {
      const b = vs[j];
      if (a.kin && b.kin) continue;
      const R = (VT[a.type].l + VT[b.type].l) / 2;
      if (Math.abs(a.x - b.x) > R || Math.abs(a.y - b.y) > R) continue;
      let best = null;
      for (const ca of vCircles(a)) for (const cb of vCircles(b)) {
        const dx = cb.x - ca.x, dy = cb.y - ca.y, d = Math.hypot(dx, dy), ov = ca.r + cb.r - d;
        if (ov > 0 && (!best || ov > best.ov)) best = { ov, nx: dx / (d || 1), ny: dy / (d || 1) };
      }
      if (!best) continue;
      const rv = (b.vx - a.vx) * best.nx + (b.vy - a.vy) * best.ny;
      if (a.kin && -rv > 60) makeDynamic(a);
      if (b.kin && -rv > 60) makeDynamic(b);
      const ma = a.kin ? 1e6 : VT[a.type].mass, mb = b.kin ? 1e6 : VT[b.type].mass, tot = ma + mb;
      a.x -= best.nx * best.ov * (mb / tot); a.y -= best.ny * best.ov * (mb / tot);
      b.x += best.nx * best.ov * (ma / tot); b.y += best.ny * best.ov * (ma / tot);
      if (rv < 0) {
        const jimp = -(1.3) * rv / (1 / ma + 1 / mb);
        if (!a.kin) { a.vx -= jimp / ma * best.nx; a.vy -= jimp / ma * best.ny; }
        if (!b.kin) { b.vx += jimp / mb * best.nx; b.vy += jimp / mb * best.ny; }
        const f = -rv;
        vehicleImpact(a, f * Math.min(1.5, mb / ma), b);
        vehicleImpact(b, f * Math.min(1.5, ma / mb), a);
        if (f > 120 && a.driver === 'player' && b.driver === 'police' || f > 120 && b.driver === 'player' && a.driver === 'police') crime(1, 'Ramming the police');
      }
      if (a.driver === 'player' || b.driver === 'player') {
        const other = a.driver === 'player' ? b : a;
        if (G.mission && G.mission.def.onTouch && other.touchCd <= 0) { other.touchCd = 1.5; G.mission.def.onTouch(G.mission, other); }
      }
    }
  }
}

function pedCollisions() {
  const P = G.player;
  for (const p of G.peds) {
    if (p.state === 'ko' && Math.hypot(p.vx, p.vy) < 20) continue;
    for (const v of G.vehicles) {
      const R = VT[v.type].l / 2 + 12;
      if (Math.abs(p.x - v.x) > R || Math.abs(p.y - v.y) > R) continue;
      for (const c of vCircles(v)) {
        const dx = p.x - c.x, dy = p.y - c.y, d = Math.hypot(dx, dy) || 1, ov = c.r + p.r - d;
        if (ov <= 0) continue;
        const spd = vSpeed(v);
        if (spd > 90 && p.state !== 'ko') {
          knockPed(p, v.vx + dx, v.vy + dy, p.kind === 'cop' ? 3 : 6);
          if (v.driver === 'player') {
            crime(p.kind === 'cop' ? 3 : 1, p.kind === 'cop' ? 'Running over a cop' : 'Hit and run', p.kind === 'civ');
            scarePeds(p.x, p.y, 250);
            G.shake = Math.min(10, G.shake + 3);
            if (G.mission && G.mission.def.onKO) G.mission.def.onKO(G.mission, p);
          }
        } else { p.x += dx / d * ov; p.y += dy / d * ov; }
        break;
      }
    }
    if (!P.vehicle) {
      const dx = p.x - P.x, dy = p.y - P.y, d = Math.hypot(dx, dy) || 1, ov = 19 - d;
      if (ov > 0) { p.x += dx / d * ov * 0.6; p.y += dy / d * ov * 0.6; P.x -= dx / d * ov * 0.4; P.y -= dy / d * ov * 0.4; }
    }
  }
  if (!P.vehicle) {
    for (const v of G.vehicles) for (const c of vCircles(v)) {
      const dx = P.x - c.x, dy = P.y - c.y, d = Math.hypot(dx, dy) || 1, ov = c.r + 10 - d;
      if (ov <= 0) continue;
      const spd = vSpeed(v);
      if (spd > 120 && !G.player.inv) {
        hurtPlayer(Math.min(45, spd * 0.08), 'hit by vehicle');
        P.inv = 0.8; G.shake = Math.min(12, G.shake + 6); Sound.crash(200);
      }
      P.x += dx / d * ov; P.y += dy / d * ov;
    }
  }
}

// ---------- crime & the cops ----------
const STAR_HEAT = [0, 1, 3, 6, 10, 15];
function crime(sev, why, needsWitness) {
  if (G.overlay) return;
  if (needsWitness) {
    let near = false;
    for (const v of G.vehicles) if (v.driver === 'police' && dist(v.x, v.y, G.player.x, G.player.y) < 600) { near = true; break; }
    if (!near) for (const p of G.peds) if (p.kind === 'cop' && dist(p.x, p.y, G.player.x, G.player.y) < 600) { near = true; break; }
    if (!near && Math.random() < 0.55) return;
  }
  const before = G.wanted;
  G.heat = Math.min(20, G.heat + sev);
  G.wanted = 0;
  for (let i = 1; i < STAR_HEAT.length; i++) if (G.heat >= STAR_HEAT[i]) G.wanted = i;
  G.wanted = Math.max(G.wanted, G.minWanted);
  G.escapeT = 0;
  if (G.wanted > before) {
    addPopup(G.player.x, G.player.y - 40, why + '!', '#ff595e');
    Sound.wanted();
    Tutorial.event('wanted');
    for (const v of G.vehicles) if (v.driver === 'police' && v.kin && dist(v.x, v.y, G.player.x, G.player.y) < 800) makeDynamic(v);
  }
}

function clearWanted(msg) {
  G.heat = 0; G.wanted = G.minWanted; G.escapeT = 0;
  if (msg) addPopup(G.player.x, G.player.y - 40, msg, '#80ed99');
}

function updateWanted(dt) {
  if (G.minWanted > G.wanted) { G.wanted = G.minWanted; G.heat = Math.max(G.heat, STAR_HEAT[G.minWanted]); }
  if (G.wanted <= 0) { G.bustT = 0; return; }
  const P = playerPos();
  let near = 1e9;
  for (const v of G.vehicles) if (v.driver === 'police' && !v.kin) near = Math.min(near, dist(v.x, v.y, P.x, P.y));
  for (const p of G.peds) if (p.kind === 'cop' && p.state !== 'ko') near = Math.min(near, dist(p.x, p.y, P.x, P.y));
  if (near > 650) G.escapeT += dt; else G.escapeT = Math.max(0, G.escapeT - dt * 0.5);
  if (G.wanted > G.minWanted && G.escapeT > 4 + G.wanted * 2.5) {
    G.wanted--; G.heat = STAR_HEAT[G.wanted]; G.escapeT = 0;
    if (G.wanted === 0) addPopup(P.x, P.y - 40, 'You lost the cops', '#80ed99');
  }
  // busted while sitting in a slow vehicle surrounded by cops
  if (G.player.vehicle && vSpeed(G.player.vehicle) < 25) {
    let cops = 0;
    for (const p of G.peds) if (p.kind === 'cop' && p.state !== 'ko' && dist(p.x, p.y, P.x, P.y) < 55) cops++;
    if (cops) G.bustT += dt * 0.6;
  }
  if (G.bustT > 1.4) busted();
  G.bustT = Math.max(0, G.bustT - dt * 0.3);
  // police dispatch
  G.policeCd -= dt;
  const want = [0, 1, 2, 3, 5, 6][G.wanted];
  const have = G.vehicles.filter(v => v.driver === 'police' && !v.kin).length;
  if (have < want && G.policeCd <= 0) {
    G.policeCd = 2.5 - G.wanted * 0.3;
    const v = spawnOnRoadRing(P.x, P.y, 700, 1000, 'police', { driver: 'police', ai: { mode: 'chase', stuck: 0, rev: 0 }, color: '#f8f9fa' });
    if (v) v.sirenOn = true;
  }
}

function spawnOnRoadRing(cx, cy, rMin, rMax, type, o) {
  for (let i = 0; i < 30; i++) {
    const a = rand(TAU), r = rand(rMin, rMax);
    const tx = Math.floor((cx + Math.cos(a) * r) / T), ty = Math.floor((cy + Math.sin(a) * r) / T);
    if (tileAt(tx, ty) !== TL.ROAD || isIntersection(tx, ty)) continue;
    const x = (tx + 0.5) * T, y = (ty + 0.5) * T;
    if (G.vehicles.some(v => dist2(v.x, v.y, x, y) < 80 * 80)) continue;
    const dir = laneDir(tx, ty);
    const v = makeVehicle(type, x, y, dir >= 0 ? DIRS[dir].ang : Math.atan2(cy - y, cx - x), o);
    G.vehicles.push(v);
    return v;
  }
  return null;
}

// ---------- ambient population ----------
function maintainPopulation(dt) {
  G.popT -= dt;
  if (G.popT > 0) return;
  G.popT = 0.25;
  const P = playerPos();
  const viewR = Math.hypot(W, H) / 2 / G.cam.zoom;
  const rIn = Math.max(520, viewR + 60), rOut = rIn + 450, kill = rOut + 400;
  G.vehicles = G.vehicles.filter(v => v.keep || v.driver === 'player' || dist(v.x, v.y, P.x, P.y) < kill + (v.kin ? 0 : 500));
  G.peds = G.peds.filter(p => !p.dead && (p.keep || dist(p.x, p.y, P.x, P.y) < kill));
  const night = G.hour >= 23 || G.hour < 5;
  const wantCars = night ? 12 : 22, wantPeds = night ? 14 : 34;
  let cars = 0; for (const v of G.vehicles) if (v.kin) cars++;
  for (let k = 0; k < 3 && cars < wantCars; k++) {
    const a = rand(TAU), r = rand(rIn, rOut);
    const tx = Math.floor((P.x + Math.cos(a) * r) / T), ty = Math.floor((P.y + Math.sin(a) * r) / T);
    if (tileAt(tx, ty) === TL.ROAD && spawnTrafficAt(tx, ty)) cars++;
  }
  let peds = 0; for (const p of G.peds) if (p.kind === 'civ') peds++;
  for (let k = 0; k < 4 && peds < wantPeds; k++) {
    const a = rand(TAU), r = rand(rIn * 0.8, rOut);
    const x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r;
    if (tileAtPx(x, y) === TL.WALK || tileAtPx(x, y) === TL.LOT) { G.peds.push(makePed('civ', x, y)); peds++; }
  }
  // patrol cops calm down when nobody is wanted
  if (G.wanted === 0) for (const v of G.vehicles) if (v.driver === 'police' && !v.kin && dist(v.x, v.y, P.x, P.y) > 900) v.keep = false;
}

function populateInitial() {
  const P = G.player;
  for (let i = 0; i < 300 && G.vehicles.filter(v => v.kin).length < 18; i++) {
    const tx = Math.floor(P.x / T) + randInt(-22, 22), ty = Math.floor(P.y / T) + randInt(-22, 22);
    if (tileAt(tx, ty) === TL.ROAD && dist((tx + .5) * T, (ty + .5) * T, P.x, P.y) > 200) spawnTrafficAt(tx, ty);
  }
  for (let i = 0; i < 400 && G.peds.length < 30; i++) {
    const x = P.x + rand(-900, 900), y = P.y + rand(-900, 900);
    if (tileAtPx(x, y) === TL.WALK && dist(x, y, P.x, P.y) > 80) G.peds.push(makePed('civ', x, y));
  }
}

// ---------- particles, popups, skid marks ----------
function addParticle(x, y, vx, vy, life, size, color, kind) {
  if (G.particles.length > 500) return;
  G.particles.push({ x, y, vx, vy, life, max: life, size, color, kind });
}
function addPopup(x, y, text, color) { G.popups.push({ x, y, text, color: color || '#fff', life: 1.6 }); }
function addSkid(v) {
  if (G.skids.length > 400) G.skids.shift();
  for (const c of vCircles(v)) G.skids.push({ x: c.x, y: c.y, a: 0.35 });
}
function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt;
    const f = p.kind === 'smoke' ? 1.5 : 3; p.vx *= Math.max(0, 1 - f * dt); p.vy *= Math.max(0, 1 - f * dt);
    if (p.kind === 'smoke') p.size += dt * 10;
  }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const p of G.popups) { p.life -= dt; p.y -= dt * 22; }
  G.popups = G.popups.filter(p => p.life > 0);
  for (const s of G.skids) s.a -= dt * 0.02;
  G.skids = G.skids.filter(s => s.a > 0);
}

function updateVehicles(dt) {
  for (const v of G.vehicles) {
    v.touchCd = Math.max(0, v.touchCd - dt);
    if (v.kin) { updateTrafficCar(v, dt); continue; }
    if (v.driver === 'police' || v.driver === 'rival' || v.driver === 'reporter') updateChaser(v, dt);
    else if (v.driver !== 'player') { v.input.thr = 0; v.input.steer = 0; v.input.hb = true; }
    physVehicle(v, dt);
    if (v.fire > 0) {
      v.fire -= dt;
      if (Math.random() < 0.7) addParticle(v.x + rand(-8, 8), v.y + rand(-8, 8), rand(-20, 20), rand(-40, -10), 0.6, rand(5, 9), pick(['#ff9f1c', '#e63946', '#ffbf69']), 'fire');
      if (v.fire <= 0) explodeVehicle(v);
    } else if (!v.burnt && v.hp < v.maxHp * 0.3 && Math.random() < 0.3) {
      addParticle(v.x, v.y, rand(-15, 15), rand(-30, -5), 1, 5, '#777', 'smoke');
    }
  }
}
