'use strict';
// ---------- HUD, minimap, map, phone, radio, tutorial ----------
const NEWS_REAL = [
  { t: 'Walmart names ex-BlackRock APAC chair Rohit Bhagat as Flipkart Group Executive Chair & CEO, effective late Feb 2027', src: 'https://corporate.walmart.com/news/2026/12/rohit-bhagat-named-ceo-of-flipkart-group' },
  { t: 'Kalyan Krishnamurthy steps down as CEO; Balaji Thiagarajan to lead Flipkart in the interim', src: 'https://www.business-standard.com/companies/news/flipkart-rohit-bhagat-executive-chair-ceo-kalyan-krishnamurthy-126120300272_1.html' },
  { t: 'Flipkart board approves special ESOP cash-out: employees can sell 5–8% of vested options at ₹713.40 each', src: 'https://www.business-standard.com/amp/companies/news/flipkart-board-approves-special-esop-cash-out-of-5-8-of-vested-options-126120401376_1.html' },
  { t: 'Flipkart Group narrows FY26 consolidated net loss to ₹8,468 crore from ₹8,646 crore', src: 'https://www.business-standard.com/companies/news/flipkart-rohit-bhagat-executive-chair-ceo-kalyan-krishnamurthy-126120300272_1.html' },
  { t: 'Bloomberg: Walmart moves to exert more control over its loss-making Indian e-commerce unit', src: 'https://www.bloomberg.com/news/articles/2026-12-03/walmart-installs-new-ceo-at-flipkart-in-india-control-push' },
  { t: 'Flipkart Minutes hits ~1,000 dark stores as the 10-minute delivery war heats up', src: 'https://www.outlookbusiness.com/corporate/flipkart-minutes-hits-1000-stores-amid-deferred-ipo' },
  { t: 'Reports: Flipkart\'s IPO plans pushed back', src: 'https://www.outlookbusiness.com/corporate/flipkart-minutes-hits-1000-stores-amid-deferred-ipo' },
];
const ADS = [
  'AD: Zipto — groceries in 10 minutes or your money back*. (*Zipto minutes are 90 seconds longer than regular minutes)',
  'AD: Blinkat — now delivering iPhones, coriander and existential dread',
  'AD: Paint & Pray Garage — new colour, new you, no questions asked',
  'TRAFFIC: Silk Board junction moving at 4 km/h. A personal best',
  'WEATHER: 24°C, light drizzle, 100% chance of potholes',
  'AD: Instamort — "We deliver before you finish ordering." Lawyers advise against this slogan',
];

function addNews(text) { G.news.unshift(text); if (G.news.length > 8) G.news.pop(); refreshTicker(); }
function refreshTicker() {
  const el = document.getElementById('tickerText');
  if (!el) return;
  const items = [...G.news, ...NEWS_REAL.map(n => 'NEWS: ' + n.t), ...ADS];
  const txt = items.join('   ★   ');
  el.textContent = txt;
  el.style.animationDuration = Math.max(60, txt.length * 0.16) + 's';
}

function banner(title, sub, color, dur) { G.banner = { title, sub: sub || '', color: color || '#ffe11b', t: dur || 3.5, max: dur || 3.5 }; }
function queueSubs(lines) {
  for (const [who, text] of lines) G.subs.push({ who, text, t: 1.8 + text.length * 0.045 });
}

// ---------------- drawing helpers ----------------
function hudText(c, text, x, y, size, color, align, font) {
  c.font = `${size}px ${font || '"Anton", Impact, sans-serif'}`;
  c.textAlign = align || 'left'; c.textBaseline = 'top';
  c.lineWidth = Math.max(3, size / 7); c.strokeStyle = 'rgba(0,0,0,0.85)'; c.lineJoin = 'round';
  c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y);
}
function wrapText(c, text, maxW) {
  const words = text.split(' '), lines = []; let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
function star(c, x, y, r, fill, stroke) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = stroke; c.stroke();
}

function drawHUD(c) {
  const P = G.player, mob = W < 700, s = mob ? 0.8 : 1;
  const bottomPad = 34;
  // --- top right: money, stars, health
  const rx = W - 16;
  hudText(c, fmtMoney(G.money), rx, 10, 34 * s, '#7bd88f', 'right');
  for (let i = 0; i < 5; i++) {
    const on = i < G.wanted, flash = on && G.escapeT > 1.5 && Math.floor(G.time * 4) % 2;
    star(c, rx - 14 - i * 30 * s, 64 * s, 12 * s, on ? (flash ? '#fff3b0' : '#ffd60a') : 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0.8)');
  }
  const bw = 170 * s, by = 84 * s;
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(rx - bw - 2, by - 2, bw + 4, 14);
  c.fillStyle = P.hp > 35 ? '#52b788' : '#e63946'; c.fillRect(rx - bw, by, bw * clamp(P.hp / P.maxHp, 0, 1), 10);
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(rx - bw - 2, by + 15, bw + 4, 7);
  c.fillStyle = '#4cc9f0'; c.fillRect(rx - bw, by + 16, bw * P.stamina, 5);
  const hh = Math.floor(G.hour), mm = Math.floor((G.hour % 1) * 60);
  hudText(c, `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}   📦 ${P.parcels}   ★ ${G.stats.rating.toFixed(1)}`, rx, by + 28, 17 * s, '#fff', 'right', '"Rajdhani", sans-serif');

  // --- top left: mission panel
  const m = G.mission;
  if (m) {
    c.font = `600 ${16 * s}px "Rajdhani", sans-serif`;
    const pw = Math.min(W * (mob ? 0.62 : 0.36), 420);
    const lines = wrapText(c, m.obj || '', pw - 24);
    const ph = 44 + lines.length * 19 * s + (m.timer != null ? 40 : 0) + (G.carrying ? 22 : 0);
    c.fillStyle = 'rgba(10,14,26,0.72)'; roundRect(c, 12, 12, pw, ph, 10); c.fill();
    c.fillStyle = m.def.gig ? '#2874f0' : '#ffe11b'; c.fillRect(12, 12, 5, ph);
    hudText(c, m.def.gig ? 'DELIVERY GIG' : m.def.title.toUpperCase(), 26, 20, 20 * s, m.def.gig ? '#8ecae6' : '#ffe11b');
    c.fillStyle = '#eef'; c.font = `600 ${16 * s}px "Rajdhani", sans-serif`; c.textAlign = 'left'; c.textBaseline = 'top';
    lines.forEach((l, i) => c.fillText(l, 26, 46 + i * 19 * s));
    let y = 46 + lines.length * 19 * s + 4;
    if (G.carrying) { c.fillStyle = '#ffe11b'; c.fillText('📦 Carrying: ' + G.carrying, 26, y); y += 22; }
    if (m.timer != null) {
      const low = m.timer < 10, col = low ? (Math.floor(G.time * 4) % 2 ? '#ff595e' : '#fff') : '#fff';
      const label = m.data.run ? 'PROMISE' : 'TIME';
      hudText(c, `⏱ ${label} ${fmtTime(m.timer)}`, 26, y, 28 * s, col);
    }
  }
  // --- vehicle panel (bottom right)
  if (P.vehicle) {
    const v = P.vehicle, kmh = Math.round(vSpeed(v) / T * 5 * 3.6);
    const vy = H - bottomPad - 70;
    hudText(c, `${kmh} km/h`, rx, vy, 30 * s, '#fff', 'right');
    hudText(c, VT[v.type].name + (v.type === 'police' ? '  (H: siren)' : ''), rx, vy + 36 * s, 16 * s, '#bde0fe', 'right', '"Rajdhani", sans-serif');
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(rx - 122, vy - 12, 124, 8);
    c.fillStyle = v.hp / v.maxHp > 0.3 ? '#f4a261' : '#e63946'; c.fillRect(rx - 120, vy - 11, 120 * v.hp / v.maxHp, 6);
  }
  // --- district toast
  if (G.zoneToast && G.zoneToast.t > 0) {
    c.globalAlpha = clamp(G.zoneToast.t, 0, 1);
    hudText(c, G.zoneToast.text, rx, H - bottomPad - (P.vehicle ? 140 : 70), 30 * s, '#ffe11b', 'right');
    c.globalAlpha = 1;
  }
  drawMinimap(c);
  drawTargetArrow(c);
  // --- prompt
  if (G.prompt) {
    c.font = `700 ${18 * s}px "Rajdhani", sans-serif`;
    const w = c.measureText(G.prompt).width + 30;
    c.fillStyle = 'rgba(10,14,26,0.8)'; roundRect(c, W / 2 - w / 2, H - bottomPad - 120, w, 34, 17); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(G.prompt, W / 2, H - bottomPad - 103);
  }
  // --- subtitles
  if (G.subs.length) {
    const sub = G.subs[0];
    c.font = `600 ${19 * s}px "Rajdhani", sans-serif`;
    const lines = wrapText(c, sub.text, Math.min(W * 0.8, 760));
    const y0 = H - bottomPad - 150 - lines.length * 24;
    lines.forEach((l, i) => {
      const tw = c.measureText(l).width;
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(W / 2 - tw / 2 - 8, y0 + i * 24 - 2, tw + 16, 24);
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'top'; c.fillText(l, W / 2, y0 + i * 24);
    });
    if (sub.who) hudText(c, sub.who, W / 2, y0 - 26, 18 * s, '#ffe11b', 'center', '"Rajdhani", sans-serif');
  }
  // --- banner
  if (G.banner && G.banner.t > 0) {
    const b = G.banner, a = Math.min(1, b.t * 2, (b.max - b.t) * 4 + 0.2);
    c.globalAlpha = clamp(a, 0, 1);
    const size = Math.min(72, W / 11);
    hudText(c, b.title, W / 2, H * 0.28, size, b.color, 'center');
    if (b.sub) {
      c.font = `700 ${20 * s}px "Rajdhani", sans-serif`;
      const lines = wrapText(c, b.sub, Math.min(W * 0.8, 700));
      lines.forEach((l, i) => hudText(c, l, W / 2, H * 0.28 + size + 10 + i * 24, 20 * s, '#fff', 'center', '"Rajdhani", sans-serif'));
    }
    c.globalAlpha = 1;
  }
  // --- hurt flash & wasted/busted
  if (G.hurtFlash > 0) {
    const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(200,0,0,${G.hurtFlash})`);
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  }
  if (G.overlay) {
    const o = G.overlay;
    c.fillStyle = o.type === 'WASTED' ? 'rgba(90,0,0,0.45)' : 'rgba(0,20,90,0.45)'; c.fillRect(0, 0, W, H);
    hudText(c, o.type, W / 2, H * 0.38, Math.min(110, W / 6), o.type === 'WASTED' ? '#e63946' : '#4cc9f0', 'center');
    hudText(c, o.sub, W / 2, H * 0.38 + Math.min(120, W / 5.5), 20, '#fff', 'center', '"Rajdhani", sans-serif');
  }
}

// ---------------- minimap ----------------
function drawMinimap(c) {
  const R = W < 700 ? 62 : 84, cx = G.touchMode ? W - 16 - R : 16 + R, cy = G.touchMode ? 150 + R : H - 34 - 16 - R;
  const P = playerPos(), ppt = R / 20, ptx = P.x / T, pty = P.y / T;
  c.save();
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.closePath();
  c.fillStyle = '#1b1f27'; c.fill();
  c.clip();
  c.translate(cx, cy);
  c.imageSmoothingEnabled = false;
  c.drawImage(World.minimap, -ptx * ppt, -pty * ppt, MW * ppt, MH * ppt);
  const toM = (x, y) => [(x / T - ptx) * ppt, (y / T - pty) * ppt];
  if (G.gpsPath.length > 1) {
    c.strokeStyle = G.target ? G.target.color : '#ffe11b'; c.lineWidth = 3; c.globalAlpha = 0.9;
    c.beginPath();
    G.gpsPath.forEach((p, i) => { const [x, y] = toM(p.x, p.y); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke(); c.globalAlpha = 1;
  }
  const blip = (x, y, col, txt, r = 6, clampEdge) => {
    let [mx, my] = toM(x, y);
    const d = Math.hypot(mx, my);
    if (d > R - 8) { if (!clampEdge) return; mx = mx / d * (R - 8); my = my / d * (R - 8); }
    c.fillStyle = col; c.beginPath(); c.arc(mx, my, r, 0, TAU); c.fill();
    c.strokeStyle = '#000'; c.lineWidth = 1.5; c.stroke();
    if (txt) { c.fillStyle = '#000'; c.font = `bold ${r * 1.5}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, mx, my + 0.5); }
  };
  for (const p of World.places) {
    if (['police', 'hospital', 'paint', 'chai'].includes(p.type)) blip(p.x, p.y, p.type === 'paint' ? '#ff006e' : p.type === 'chai' ? '#c08552' : p.type === 'police' ? '#4361ee' : '#fff', p.icon, 5);
  }
  for (const s of storePlaces()) blip(s.x, s.y, '#2874f0', 'M', 6);
  if (!G.mission && G.story < STORY.length) { const g = placeById(STORY[G.story].giver); blip(g.x, g.y, '#ffe11b', '!', 7, true); }
  for (const z of G.zones) if (!z.done) blip(z.x, z.y, '#7b2cbf', '', 7);
  for (const t of G.tokens) if (!t.taken) blip(t.x, t.y, '#ffe11b', '', 4);
  for (const v of G.vehicles) {
    if (v.driver === 'police' && !v.kin) blip(v.x, v.y, Math.floor(G.time * 6) % 2 ? '#e63946' : '#4361ee', '', 4);
    else if ((v.driver === 'rival' || v.driver === 'reporter') && !v.burnt) blip(v.x, v.y, GANGS[v.gang] ? GANGS[v.gang].color : '#fff', '', 4);
  }
  if (G.target) blip(G.target.x, G.target.y, G.target.color, '', 7, true);
  c.restore();
  // player arrow
  c.save(); c.translate(cx, cy); c.rotate((G.player.vehicle ? G.player.vehicle.angle : G.player.angle) + Math.PI / 2);
  c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath(); c.fill(); c.stroke();
  c.restore();
  c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.lineWidth = 4; c.strokeStyle = G.wanted ? (Math.floor(G.time * 4) % 2 ? '#e63946' : '#4361ee') : 'rgba(0,0,0,0.85)'; c.stroke();
  hudText(c, districtAt(P.x, P.y), cx, cy + R + 4, 14, '#fff', 'center', '"Rajdhani", sans-serif');
}

function drawTargetArrow(c) {
  if (!G.target) return;
  const s = worldToScreen(G.target.x, G.target.y), P = playerPos();
  const d = Math.round(dist(P.x, P.y, G.target.x, G.target.y) / T * 5);
  const m = 50;
  if (s.x > m && s.x < W - m && s.y > m && s.y < H - m - 34) {
    const bob = Math.sin(G.time * 5) * 6;
    c.fillStyle = G.target.color; c.strokeStyle = '#000'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(s.x, s.y - 30 + bob); c.lineTo(s.x - 12, s.y - 52 + bob); c.lineTo(s.x + 12, s.y - 52 + bob); c.closePath(); c.fill(); c.stroke();
    hudText(c, `${G.target.label} · ${d}m`, s.x, s.y - 78 + bob, 15, '#fff', 'center', '"Rajdhani", sans-serif');
    return;
  }
  const a = Math.atan2(s.y - H / 2, s.x - W / 2);
  const ex = clamp(W / 2 + Math.cos(a) * W, m, W - m), ey = clamp(H / 2 + Math.sin(a) * H, m + 60, H - m - 40);
  c.save(); c.translate(ex, ey); c.rotate(a);
  c.fillStyle = G.target.color; c.strokeStyle = '#000'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(18, 0); c.lineTo(-10, -12); c.lineTo(-4, 0); c.lineTo(-10, 12); c.closePath(); c.fill(); c.stroke();
  c.restore();
  hudText(c, `${d}m`, ex, ey + 16, 14, '#fff', 'center', '"Rajdhani", sans-serif');
}

// ---------------- full-screen map ----------------
function openMap() {
  G.paused = true;
  document.getElementById('mapScreen').classList.remove('hidden');
  drawFullMap();
  Tutorial.event('map');
}
function closeOverlays() {
  document.getElementById('mapScreen').classList.add('hidden');
  document.getElementById('phone').classList.add('hidden');
  G.paused = false;
}
function drawFullMap() {
  const cv = document.getElementById('mapCanvas');
  const size = Math.min(window.innerWidth - 40, window.innerHeight - 120);
  cv.width = size * DPR; cv.height = size * DPR; cv.style.width = size + 'px'; cv.style.height = size + 'px';
  const c = cv.getContext('2d');
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(World.minimap, 0, 0, size, size);
  const k = size / (MW * T);
  c.font = `bold ${Math.max(9, size / 75)}px Rajdhani, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < 16; i++) {
    const bx = (i % 4) * 2 + 1, by = Math.floor(i / 4) * 2 + 1;
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillText(DISTRICTS[i].toUpperCase(), (bx * BLOCK + 1) * T * k, (by * BLOCK + 1) * T * k);
  }
  const dot = (x, y, col, txt, r) => {
    c.fillStyle = col; c.beginPath(); c.arc(x * k, y * k, r, 0, TAU); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1.5; c.stroke();
    if (txt) { c.fillStyle = '#000'; c.font = `bold ${r * 1.4}px sans-serif`; c.fillText(txt, x * k, y * k + 0.5); }
  };
  for (const p of World.places) {
    const col = { hq: '#2874f0', police: '#4361ee', hospital: '#fff', paint: '#ff006e', chai: '#c08552', exchange: '#adb5bd', walmart: '#0071ce', oldoffice: '#adb5bd', rival: p.color, warehouse: '#6d6875', store: '#2874f0' }[p.type];
    if (p.type === 'warehouse' && G.extraStores.includes(p.id)) dot(p.x, p.y, '#2874f0', 'M', 8);
    else dot(p.x, p.y, col, p.icon, p.type === 'hq' ? 10 : 7);
  }
  if (!G.mission && G.story < STORY.length) { const g = placeById(STORY[G.story].giver); dot(g.x, g.y - 24, '#ffe11b', '!', 9); }
  if (G.target) dot(G.target.x, G.target.y, G.target.color, '◎', 9);
  const P = playerPos();
  dot(P.x, P.y, '#fff', '', 6);
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(P.x * k, P.y * k, 12 + Math.sin(Date.now() / 200) * 3, 0, TAU); c.stroke();
}

// ---------------- phone ----------------
function openPhone(tab) {
  G.paused = true;
  document.getElementById('phone').classList.remove('hidden');
  phoneTab(tab || 'missions');
}
function phoneTab(tab) {
  document.querySelectorAll('#phone .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const el = document.getElementById('phoneBody');
  const st = G.stats;
  if (tab === 'missions') {
    el.innerHTML = '<h3>Story</h3>' + STORY.map((m, i) => {
      const state = i < G.story ? '✅' : i === G.story ? '👉' : '🔒';
      const giver = placeById(m.giver);
      return `<div class="row ${i === G.story ? 'cur' : ''}"><span>${state} ${i + 1}. ${m.title}</span><small>${i === G.story ? 'Start at: ' + giver.name : i < G.story ? 'Reward ' + fmtMoney(m.reward) : ''}</small></div>`;
    }).join('') + `<h3>Side hustle</h3><div class="row"><span>🛵 Delivery gigs</span><small>Press E at any blue M store</small></div>
      <div class="row"><span>🏪 Minutes stores open</span><small>${storePlaces().length}</small></div>` +
      (G.mission ? `<h3>Active</h3><div class="row cur"><span>${G.mission.def.title}</span><small>${G.mission.obj}</small></div><button class="btn danger" id="abandonBtn">Abandon mission</button>` : '');
    const ab = document.getElementById('abandonBtn');
    if (ab) ab.onclick = () => { endMission(false, 'Abandoned'); closeOverlays(); };
  } else if (tab === 'stats') {
    el.innerHTML = `<h3>Rider profile</h3>
      <div class="row"><span>Cash</span><b>${fmtMoney(G.money)}</b></div>
      <div class="row"><span>Customer rating</span><b>${st.rating.toFixed(2)} ★</b></div>
      <div class="row"><span>Deliveries</span><b>${st.deliveries}</b></div>
      <div class="row"><span>Distance ridden</span><b>${(st.distance * 5 / 1000).toFixed(1)} km</b></div>
      <div class="row"><span>Vehicles "borrowed"</span><b>${st.jacked}</b></div>
      <div class="row"><span>Crashes</span><b>${st.crashes}</b></div>
      <div class="row"><span>Times busted / wasted</span><b>${st.busted} / ${st.wasted}</b></div>
      <div class="row"><span>Story progress</span><b>${Math.min(G.story, STORY.length)} / ${STORY.length}</b></div>`;
  } else if (tab === 'news') {
    el.innerHTML = '<h3>Real headlines (Dec 2026)</h3>' + NEWS_REAL.map(n => `<div class="row news"><span>${n.t}</span><a href="${n.src}" target="_blank" rel="noopener">source ↗</a></div>`).join('') +
      '<h3>FLIP FM (in-game)</h3>' + (G.news.length ? G.news.map(n => `<div class="row news"><span>${n}</span></div>`).join('') : '<div class="row"><span>No breaking news yet. Go make some.</span></div>');
  } else if (tab === 'controls') {
    el.innerHTML = `<h3>Controls</h3>
      <div class="row"><span>Move / drive</span><b>WASD / Arrows</b></div>
      <div class="row"><span>Sprint</span><b>Shift</b></div>
      <div class="row"><span>Enter / exit vehicle</span><b>F</b></div>
      <div class="row"><span>Handbrake (vehicle) / Punch (foot)</span><b>Space</b></div>
      <div class="row"><span>Throw parcel</span><b>Q / Mouse click</b></div>
      <div class="row"><span>Interact (gigs, chai, garage)</span><b>E</b></div>
      <div class="row"><span>Horn / police siren</span><b>H</b></div>
      <div class="row"><span>Map</span><b>M</b></div>
      <div class="row"><span>Phone / pause</span><b>P / Esc</b></div>
      <div class="row"><span>Sound on/off</span><b>N</b></div>
      <button class="btn" id="replayTut">Replay tutorial</button>`;
    document.getElementById('replayTut').onclick = () => { closeOverlays(); Tutorial.start(); };
  } else if (tab === 'settings') {
    el.innerHTML = `<h3>Settings</h3>
      <div class="row"><span>Sound</span><button class="btn small" id="sndBtn">${Sound.on ? 'ON' : 'OFF'}</button></div>
      <div class="row"><span>Save</span><button class="btn small" id="saveBtn">Save now</button></div>
      <div class="row"><span>Start over</span><button class="btn small danger" id="resetBtn">Reset progress</button></div>
      <p class="fine">Unofficial fan-made parody. Not affiliated with or endorsed by Flipkart, Walmart, Rockstar Games or any company mentioned. Rival brands are fictional.</p>`;
    document.getElementById('sndBtn').onclick = e => { e.target.textContent = Sound.toggle() ? 'ON' : 'OFF'; };
    document.getElementById('saveBtn').onclick = e => { saveGame(); e.target.textContent = 'Saved ✓'; };
    document.getElementById('resetBtn').onclick = () => {
      if (confirmReset()) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} location.reload(); }
    };
  }
}
let _resetArmed = 0;
function confirmReset() {
  if (Date.now() - _resetArmed < 3000) return true;
  _resetArmed = Date.now();
  const b = document.getElementById('resetBtn'); if (b) b.textContent = 'Click again to confirm';
  return false;
}

// ---------------- tutorial ----------------
const Tutorial = {
  active: false, step: 0, acc: 0, el: null,
  steps: [
    { title: 'Welcome, rider!', text: 'You\'re a brand-new <b>Flipkart Minutes</b> delivery partner in Bengaluru. Let\'s learn the basics.<br><br>Walk with <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> or the arrow keys.', ev: 'walk', need: 160 },
    { title: 'Sprint', text: 'Hold <kbd>Shift</kbd> while moving to sprint. The blue bar under your health is stamina.', ev: 'sprint', need: 0.8 },
    { title: 'Grab your scooter', text: 'Your blue Minutes scooter is parked nearby — follow the yellow arrow. Walk up to it and press <kbd>F</kbd> to hop on.', ev: 'enter', need: 1, start: 'scooter' },
    { title: 'Ride!', text: '<kbd>W</kbd> accelerate · <kbd>S</kbd> brake / reverse · <kbd>A</kbd> <kbd>D</kbd> steer.<br>Ride to the yellow marker. Traffic drives on the <b>left</b>, just like real Bengaluru.', ev: 'reach', need: 1, start: 'checkpoint' },
    { title: 'Handbrake drift', text: 'Hold <kbd>Space</kbd> while moving fast to handbrake and drift around corners. Try it!', ev: 'drift', need: 1 },
    { title: 'Hop off', text: 'Press <kbd>F</kbd> again to get off. You can take almost <b>any</b> vehicle with F — autos, BMTC buses, even police jeeps. But taking someone\'s ride is a crime!', ev: 'exit', need: 1 },
    { title: 'Parcels & punches', text: 'On foot, press <kbd>Q</kbd> or <b>click</b> to throw a parcel. <kbd>Space</kbd> punches. Refill parcels at any Minutes store. Throw one now!', ev: 'throw', need: 1 },
    { title: 'Wanted level', text: 'Hit-and-runs, carjacking and fights earn ★ <b>wanted stars</b>. Cops will chase you — get caught on foot and you\'re <b>BUSTED</b>.<br>Break line of sight to lose them, or respray at a <b>Paint &amp; Pray</b> garage (pink $ on the map).', ev: 'next' },
    { title: 'Map & phone', text: 'Press <kbd>M</kbd> for the city map, <kbd>P</kbd> for your phone (missions, stats, real news, controls). Open the map now, then press <kbd>M</kbd> again to close it.', ev: 'map', need: 1 },
    { title: 'You\'re ready!', text: '<b style="color:#ffe11b">Yellow !</b> = story missions. Your first one starts at this store.<br><b style="color:#8ecae6">Blue M</b> = Minutes dark stores. Press <kbd>E</kbd> there for quick delivery gigs.<br>☕ Chai Points heal you. Tune in to <b>FLIP FM</b> (bottom) for the latest Flipkart news.', ev: 'next', last: true },
  ],
  start() {
    this.active = true; this.step = 0; this.acc = 0;
    this.el = document.getElementById('tutorial');
    this.el.classList.remove('hidden');
    this.render();
  },
  render() {
    const s = this.steps[this.step];
    this.el.innerHTML = `<div class="tut-head"><span>TUTORIAL ${this.step + 1}/${this.steps.length}</span><button id="tutSkip">Skip tutorial ✕</button></div>
      <h2>${s.title}</h2><p>${s.text}</p>
      <div class="tut-bar"><i style="width:${(this.step / this.steps.length) * 100}%"></i></div>
      ${s.ev === 'next' ? `<button class="btn" id="tutNext">${s.last ? 'Let\'s ride! 🛵' : 'Got it →'}</button>` : '<div class="tut-wait">Do it to continue…</div>'}`;
    document.getElementById('tutSkip').onclick = () => this.finish();
    const nb = document.getElementById('tutNext');
    if (nb) nb.onclick = () => this.advance();
    if (s.start === 'scooter') {
      const v = G.player.lastVehicle || G.vehicles.find(x => x.mine);
      if (v && !G.player.vehicle) setTarget(v.x, v.y, 'Your scooter', '#ffe11b');
      if (G.player.vehicle) this.advance();
    }
    if (s.start === 'checkpoint') {
      const r = nearestRoadTile(G.player.x, G.player.y), f = new Int16Array(MW * MH);
      bfsRoads(f, r.tx, r.ty);
      let best = null;
      for (let i = 0; i < f.length && !best; i++) {
        const j = randInt(0, f.length - 1);
        if (f[j] >= 9 && f[j] <= 13) best = j;
      }
      if (best == null) best = r.ty * MW + r.tx + 8;
      this.cp = { x: (best % MW + 0.5) * T, y: (Math.floor(best / MW) + 0.5) * T };
      setTarget(this.cp.x, this.cp.y, 'Checkpoint', '#ffe11b');
    }
  },
  event(name, amt = 1) {
    if (!this.active) return;
    const s = this.steps[this.step];
    if (s.ev !== name) return;
    this.acc += amt;
    if (this.acc >= (s.need || 1)) this.advance();
  },
  advance() {
    const s = this.steps[this.step];
    if (s.start) G.target = null;
    this.step++; this.acc = 0;
    if (this.step >= this.steps.length) return this.finish();
    Sound.coin();
    this.render();
  },
  update() {
    if (!this.active) return;
    const s = this.steps[this.step];
    if (s.ev === 'reach' && this.cp && reached(this.cp.x, this.cp.y, 70)) this.event('reach');
    if (s.start === 'scooter' && G.target && !G.player.vehicle) {
      const v = G.player.lastVehicle || G.vehicles.find(x => x.mine);
      if (v) { G.target.x = v.x; G.target.y = v.y; }
    }
  },
  finish() {
    this.active = false;
    if (this.el) this.el.classList.add('hidden');
    G.target = null;
    G.tutorialDone = true;
    G.missionCd = 1.5;
    saveGame();
    banner('BENGALURU AWAITS', 'Head to the yellow ! to start your first shift', '#ffe11b', 4);
  },
};
