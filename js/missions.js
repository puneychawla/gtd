'use strict';
// ---------- missions: story (inspired by real Dec-2026 headlines) + repeatable gigs ----------
const CUSTOMERS = [
  { who: 'a startup founder', item: 'a phone charger', note: '"closing a funding round in 5 mins"' },
  { who: 'Hostel Room 204', item: 'Maggi x12', note: 'exam tomorrow, obviously' },
  { who: 'Shanti Aunty', item: 'coriander (free)', note: 'will rate 1 star if no free dhaniya' },
  { who: 'a gamer', item: 'an energy drink', note: 'mid-match, do not ring the bell' },
  { who: 'a wedding planner', item: '200 marigolds', note: 'baraat ETA 8 mins' },
  { who: 'a cricket fan', item: 'a new TV', note: 'super over has started' },
  { who: 'a WFH dad', item: 'diapers', note: 'on mute, panicking' },
  { who: 'an IT manager', item: 'filter coffee powder', note: 'stand-up meeting in 3 mins' },
  { who: 'a Koramangala cafe', item: 'oat milk', note: 'the queue is out the door' },
  { who: 'a college fest', item: 'speaker cables', note: 'DJ is stalling' },
];

function setTarget(x, y, label, color) { G.target = { x, y, label, color: color || '#ffe11b' }; G.gpsT = 0; }
function startTimer(m, sec, msg) { m.timer = sec; m.timerMax = sec; m.timeoutMsg = msg; }
function reached(x, y, r = 60) { const P = playerPos(); return dist(P.x, P.y, x, y) < r; }

function spawnMissionChaser(m, gang, driver, type) {
  const P = playerPos();
  const v = spawnOnRoadRing(P.x, P.y, 520, 900, type || 'scooter', {
    driver: driver || 'rival', gang, color: GANGS[gang].color, keep: true,
    ai: { mode: 'chase', stuck: 0, rev: 0 },
  });
  if (v) { v.missionKeep = true; m.spawned.push(v); }
  return v;
}

const _hubFields = {};
function hubField(id) {
  if (!_hubFields[id]) {
    const p = placeById(id), f = new Int16Array(MW * MH), r = nearestRoadTile(p.x, p.y);
    bfsRoads(f, r.tx, r.ty);
    _hubFields[id] = f;
  }
  return _hubFields[id];
}

function newRun(m, fx, fy, minT, maxT, slack) {
  const d = randomSidewalk(fx, fy, minT, maxT), c = pick(CUSTOMERS);
  const tiles = dist(fx, fy, d.x, d.y) / T;
  m.data.run = { x: d.x, y: d.y, c, tiles };
  setTarget(d.x, d.y, c.who, '#2874f0');
  G.carrying = c.item;
  if (slack !== null) startTimer(m, Math.round(tiles * (slack || 0.5) + 14), 'Order cancelled. The customer switched apps.');
  m.obj = `Deliver ${c.item} to ${c.who} (${districtAt(d.x, d.y)}) — ${c.note}`;
  return m.data.run;
}

function rivalSnatch(m, v, secs) {
  if (v.driver !== 'rival') return;
  if (m.timer != null) m.timer -= secs;
  hurtPlayer(5);
  addPopup(G.player.x, G.player.y - 30, `Items snatched! -${secs}s`, '#ff595e');
  Sound.punch();
}

// ---------------- repeatable gig ----------------
const GIG = {
  id: 'gig', title: 'Minutes Delivery Gig', gig: true,
  setup(m) {
    const s = m.store;
    const r = newRun(m, s.x, s.y, 10, 30, 0.45);
    m.reward = Math.round(110 + r.tiles * 9);
  },
  update(m) {
    const r = m.data.run;
    if (reached(r.x, r.y)) {
      if (m.timer / m.timerMax > 0.5) { m.tip = Math.round(m.reward * 0.5); }
      G.stats.deliveries++;
      return true;
    }
  },
};

// ---------------- story ----------------
const STORY = [
  {
    id: 'm1', title: 'First Shift', giver: 'store1', reward: 500,
    intro: [
      ['Priya · Minutes Control', 'Welcome to Flipkart Minutes, rider! Our promise: groceries in ten minutes.'],
      ['Priya · Minutes Control', 'Order #1 — a phone charger for a founder "about to close a funding round".'],
      ['Priya · Minutes Control', 'The timer is the ten-minute promise. Break it and they tweet about us.'],
    ],
    setup(m) {
      const s = placeById('store1');
      if (!G.player.vehicle) {
        const v = makeVehicle('scooter', s.x + T, s.y + T * 1.2, 0, { color: '#2874f0', gang: 'minutes', keep: true });
        v.mine = true; v.missionKeep = true; G.vehicles.push(v); m.spawned.push(v);
        addPopup(v.x, v.y - 30, 'Your Minutes scooter', '#ffe11b');
      }
      const r = newRun(m, s.x, s.y, 16, 26, 0.55);
      m.data.c = r.c;
    },
    update(m) { const r = m.data.run; if (reached(r.x, r.y)) { G.stats.deliveries++; return true; } },
    outro: 'The founder rated you 5★ and promised you ESOPs. (He has no ESOPs.)',
  },
  {
    id: 'm2', title: 'The 10-Minute War', giver: 'store2', reward: 1500,
    intro: [
      ['Priya · Minutes Control', 'Quick commerce is a war zone. Blinkat riders are swarming HSR.'],
      ['Priya · Minutes Control', 'Three orders, back to back. If a Blinkat rider bumps you, they snatch items — and seconds.'],
      ['Priya · Minutes Control', 'Tip: throw parcels (Q / click) or ram them off their scooters.'],
    ],
    setup(m) {
      m.data.n = 0;
      newRun(m, G.player.x, G.player.y, 12, 22, 0.55);
      for (let i = 0; i < 2; i++) spawnMissionChaser(m, 'blinkat');
    },
    update(m, dt) {
      const r = m.data.run;
      m.obj = `Order ${m.data.n + 1}/3 — deliver ${r.c.item} to ${r.c.who} (${districtAt(r.x, r.y)})`;
      if (reached(r.x, r.y)) {
        m.data.n++; G.stats.deliveries++; G.money += 200;
        addPopup(G.player.x, G.player.y - 30, '+₹200', '#80ed99'); Sound.coin();
        if (m.data.n >= 3) return true;
        newRun(m, r.x, r.y, 12, 22, 0.55);
      }
      const alive = m.spawned.filter(v => v.driver === 'rival' && !v.burnt).length;
      m.data.respawn = (m.data.respawn || 0) - dt;
      if (alive < 2 && m.data.respawn <= 0) { spawnMissionChaser(m, 'blinkat'); m.data.respawn = 6; }
    },
    onTouch(m, v) { rivalSnatch(m, v, 6); },
    outro: 'Three for three. Blinkat is filing a complaint with nobody in particular.',
  },
  {
    id: 'm3', title: 'The 1,000th Dark Store', giver: 'hq', reward: 2500,
    intro: [
      ['Arjun · Head of Expansion', 'News says Minutes just crossed 1,000 dark stores. Number 1,000 has to actually open.'],
      ['Arjun · Head of Expansion', 'Zipto squatted on three vacant warehouses. Clear their crew and hold each lot.'],
      ['Arjun · Head of Expansion', 'A lot is ours only when no Zipto rider is standing in it. Punch, throw, ram.'],
    ],
    setup(m) {
      m.data.zones = ['wh1', 'wh2', 'wh3'].map(id => {
        const p = placeById(id);
        return { id, x: p.zx, y: p.zy, r: 130, prog: 0, done: false, spawned: false, name: p.name, peds: [] };
      });
      G.zones = m.data.zones;
    },
    update(m, dt) {
      const P = playerPos();
      const open = m.data.zones.filter(z => !z.done);
      if (!open.length) return true;
      open.sort((a, b) => dist(P.x, P.y, a.x, a.y) - dist(P.x, P.y, b.x, b.y));
      const z = open[0];
      setTargetSoft(z.x, z.y, z.name, '#7b2cbf');
      for (const zz of open) {
        if (!zz.spawned && dist(P.x, P.y, zz.x, zz.y) < 750) {
          zz.spawned = true;
          for (let i = 0; i < 4; i++) {
            const p = makePed('rival', zz.x + rand(-90, 90), zz.y + rand(-50, 50), { gang: 'zipto', keep: true });
            G.peds.push(p); zz.peds.push(p);
          }
          spawnMissionChaser(m, 'zipto');
        }
        const guards = zz.peds.filter(p => !p.dead && p.state !== 'ko' && dist(p.x, p.y, zz.x, zz.y) < zz.r * 1.8).length;
        zz.guards = guards;
        if (dist(P.x, P.y, zz.x, zz.y) < zz.r) {
          if (guards === 0 && zz.spawned) zz.prog += dt / 6; else zz.prog = Math.max(0, zz.prog - dt * 0.1);
        }
        if (zz.prog >= 1 && !zz.done) {
          zz.done = true;
          if (!G.extraStores.includes(zz.id)) G.extraStores.push(zz.id);
          G.money += 500; Sound.coin();
          banner('LOT SECURED', zz.name + ' is now a Minutes store', '#80ed99');
          addNews(`BREAKING: Flipkart Minutes opens a new dark store in ${districtAt(zz.x, zz.y)} after a "spirited negotiation" with Zipto.`);
        }
      }
      const done = 3 - open.length;
      m.obj = `Secure the Zipto-held warehouses (${done}/3). Nearest: ${z.name}` + (z.spawned ? ` — guards left: ${z.guards}` : '');
    },
    outro: 'Store #1,000 is open. The ribbon was cut with a box cutter. Very on-brand.',
  },
  {
    id: 'm4', title: 'ESOP Liquidity Event', giver: 'hq', reward: 2000,
    intro: [
      ['Meera · HR', 'Real news: the board approved a special ESOP cash-out — 5 to 8% of vested options at ₹713.40 each.'],
      ['Meera · HR', 'Less real news: the option certificates just blew out of the 14th-floor window.'],
      ['Meera · HR', 'Collect all 8 before the window closes, then bring them back to HQ to cash out.'],
    ],
    setup(m) {
      const hq = placeById('hq');
      G.tokens = [];
      for (let i = 0; i < 8; i++) { const s = randomSidewalk(hq.x, hq.y, 4, 22); G.tokens.push({ x: s.x, y: s.y, taken: false }); }
      startTimer(m, 150, 'The liquidity window closed. Better luck next buyback.');
      m.data.n = 0;
    },
    update(m) {
      const P = playerPos();
      for (const t of G.tokens) if (!t.taken && dist(P.x, P.y, t.x, t.y) < 36) {
        t.taken = true; m.data.n++; G.money += 713; Sound.coin();
        addPopup(t.x, t.y - 20, '+₹713.40', '#ffe11b');
      }
      if (m.data.n < 8) {
        let best = null, bd = 1e9;
        for (const t of G.tokens) if (!t.taken) { const d = dist(P.x, P.y, t.x, t.y); if (d < bd) { bd = d; best = t; } }
        setTargetSoft(best.x, best.y, 'ESOP certificate', '#ffe11b');
        m.obj = `Collect ESOP certificates (${m.data.n}/8) — ₹713.40 each`;
      } else {
        const hq = placeById('hq');
        setTargetSoft(hq.x, hq.y, 'Flipkart HQ', '#2874f0');
        m.obj = 'All 8 collected! Bring them to Flipkart HQ to cash out.';
        if (reached(hq.x, hq.y, 70)) { G.tokens = []; return true; }
      }
    },
    outro: 'Cashed out at ₹713.40 a pop. Somewhere a CA is crying into a spreadsheet.',
  },
  {
    id: 'm5', title: 'Roadshow, Interrupted', giver: 'hq', reward: 4000,
    intro: [
      ['Kabir · Investor Relations', 'The IPO roadshow deck is final. FINAL final. Rush it to the Stock Exchange Annex.'],
      ['Kabir · Investor Relations', 'Business reporters are everywhere. Do not let them get a photo of it.'],
    ],
    setup(m) {
      m.data.phase = 0; m.data.leak = 0;
      const ex = placeById('exchange');
      setTarget(ex.x, ex.y, 'Stock Exchange Annex', '#adb5bd');
      G.carrying = 'IPO roadshow deck';
      startTimer(m, 60, 'Too slow — the roadshow slot went to someone else.');
    },
    update(m, dt) {
      const ex = placeById('exchange'), hq = placeById('hq');
      if (m.data.phase === 0) {
        m.obj = 'Deliver the IPO roadshow deck to the Stock Exchange Annex';
        if (reached(ex.x, ex.y, 70)) {
          m.data.phase = 1; m.timer = null;
          queueSubs([
            ['Kabir · Investor Relations', 'STOP. Reports say the IPO has been pushed back.'],
            ['Kabir · Investor Relations', 'Bring the deck home before the press photographs it. Three reporters are already on you!'],
          ]);
          for (let i = 0; i < 3; i++) spawnMissionChaser(m, 'press', 'reporter');
          setTarget(hq.x, hq.y, 'Flipkart HQ', '#2874f0');
          banner('IPO POSTPONED', 'Get the deck back to HQ', '#ffd166');
        }
        return;
      }
      const P = playerPos();
      let close = false;
      for (const v of m.spawned) if (v.driver === 'reporter' && !v.burnt && dist(v.x, v.y, P.x, P.y) < 120) close = true;
      if (close) { m.data.leak += dt; if (Math.random() < dt * 4) addPopup(P.x + rand(-30, 30), P.y - 30, '📸 click', '#fff'); }
      else m.data.leak = Math.max(0, m.data.leak - dt * 0.25);
      m.obj = `Return the deck to HQ. Shake off the press! Leak meter: ${Math.round(m.data.leak / 4 * 100)}%`;
      if (m.data.leak >= 4) return 'Leaked! "EXCLUSIVE: The deck they didn\'t want you to see" is trending.';
      if (reached(hq.x, hq.y, 70)) return true;
    },
    outro: 'Deck locked in the vault. The IPO will happen "when the time is right". Classic.',
  },
  {
    id: 'm6', title: 'Changing of the Guard', giver: 'walmart', reward: 5000,
    intro: [
      ['Board Secretary', 'Big week: Walmart named a new Executive Chair & CEO for Flipkart, joining in February 2027.'],
      ['Board Secretary', 'Before the handover, the transition binders must move from the Old Koramangala Office to HQ.'],
      ['Board Secretary', 'Zipto\'s "industry analysts" want a peek, and traffic police think you\'re a getaway rider. Move!'],
    ],
    setup(m) {
      m.data.phase = 0;
      const o = placeById('oldoffice');
      setTarget(o.x, o.y, 'Old Koramangala Office', '#adb5bd');
    },
    update(m, dt) {
      const o = placeById('oldoffice'), hq = placeById('hq');
      const d = m.data;
      if (d.phase === 0) {
        m.obj = 'Pick up the transition binders at the Old Koramangala Office';
        if (reached(o.x, o.y, 70)) {
          d.phase = 1; G.carrying = 'transition binders'; G.minWanted = 2; crime(3, 'Suspicious rider');
          setTarget(hq.x, hq.y, 'Flipkart HQ', '#2874f0');
          for (let i = 0; i < 2; i++) spawnMissionChaser(m, 'zipto');
          startTimer(m, 120, 'The handover meeting started without the binders.');
        }
        return;
      }
      if (d.snatcher) {
        const s = d.snatcher;
        if (s.burnt || s.hp <= 0 || s.driver !== 'rival') {
          d.drop = { x: s.x, y: s.y }; d.snatcher = null;
          setTarget(d.drop.x, d.drop.y, 'Dropped binders', '#ffe11b');
          addPopup(s.x, s.y - 30, 'Binders dropped!', '#ffe11b');
        } else {
          setTargetSoft(s.x, s.y, 'Zipto snatcher', '#7b2cbf');
          m.obj = 'A Zipto rider snatched the binders! Ram them or knock them off before they reach the Zipto Hub.';
          const hub = placeById('zipto');
          if (dist(s.x, s.y, hub.x, hub.y) < 160) return 'The binders reached Zipto\'s "analysts". Expect a very detailed blog post.';
        }
        return;
      }
      if (d.drop) {
        m.obj = 'Grab the dropped binders!';
        if (reached(d.drop.x, d.drop.y, 45)) { d.drop = null; G.carrying = 'transition binders'; setTarget(hq.x, hq.y, 'Flipkart HQ', '#2874f0'); Sound.coin(); }
        return;
      }
      m.obj = 'Deliver the transition binders to Flipkart HQ. Zipto riders will try to snatch them.';
      if (reached(hq.x, hq.y, 70)) return true;
      const alive = m.spawned.filter(v => v.driver === 'rival' && !v.burnt).length;
      d.respawn = (d.respawn || 0) - dt;
      if (alive < 2 && d.respawn <= 0) { spawnMissionChaser(m, 'zipto'); d.respawn = 8; }
    },
    onTouch(m, v) {
      const d = m.data;
      if (v.driver !== 'rival' || d.phase !== 1 || d.snatcher || d.drop) return;
      d.snatcher = v; G.carrying = null;
      v.ai = { mode: 'flee', field: hubField('zipto'), stuck: 0, rev: 0 };
      v.boost = 0.85;
      addPopup(G.player.x, G.player.y - 30, 'BINDERS SNATCHED!', '#ff595e');
      Sound.wanted();
    },
    outro: 'Binders delivered. The interim team says thanks. February is going to be interesting.',
  },
  {
    id: 'm7', title: 'Big Billion Days', giver: 'hq', reward: 10000,
    intro: [
      ['Arjun · Head of Expansion', 'It\'s Big Billion Days. Every order in Bengaluru is ours tonight.'],
      ['Arjun · Head of Expansion', 'Earn ₹8,000 in deliveries in three minutes. Cops, rivals, potholes — ignore them all.'],
    ],
    setup(m) {
      m.data.earned = 0;
      G.minWanted = 1; crime(1, 'Big Billion Days traffic chaos');
      newRun(m, G.player.x, G.player.y, 8, 20, null);
      startTimer(m, 180, 'Sale\'s over! You missed the target.');
      for (let i = 0; i < 2; i++) spawnMissionChaser(m, 'instamort');
    },
    update(m, dt) {
      const r = m.data.run;
      m.obj = `Big Billion Days: ${fmtMoney(m.data.earned)} / ₹8,000 — deliver ${r.c.item} to ${r.c.who}`;
      if (reached(r.x, r.y)) {
        const pay = Math.round(260 + r.tiles * 16);
        m.data.earned += pay; G.money += pay; G.stats.deliveries++;
        addPopup(G.player.x, G.player.y - 30, '+' + fmtMoney(pay), '#80ed99'); Sound.coin();
        if (m.data.earned >= 8000) return true;
        newRun(m, r.x, r.y, 8, 20, null);
      }
      const alive = m.spawned.filter(v => v.driver === 'rival' && !v.burnt).length;
      m.data.respawn = (m.data.respawn || 0) - dt;
      if (alive < 3 && m.data.respawn <= 0) { spawnMissionChaser(m, pick(['instamort', 'blinkat', 'zipto'])); m.data.respawn = 7; }
    },
    onTouch(m, v) { rivalSnatch(m, v, 4); },
    outro: 'Big Billion Days: SMASHED. You\'re Employee of the Month — and Bengaluru\'s most wanted rider.',
  },
];

function setTargetSoft(x, y, label, color) {
  if (!G.target || Math.abs(G.target.x - x) > 1 || Math.abs(G.target.y - y) > 1) {
    const moved = !G.target || dist(G.target.x, G.target.y, x, y) > T;
    G.target = { x, y, label, color };
    if (moved) G.gpsT = 0;
  }
}

// ---------------- mission runner ----------------
function startMission(def, extra) {
  const m = { def, t: 0, timer: null, timerMax: 0, obj: '', data: {}, spawned: [] };
  Object.assign(m, extra || {});
  G.mission = m;
  if (def.intro) queueSubs(def.intro);
  def.setup(m);
  if (!def.gig) banner(def.title.toUpperCase(), 'Mission ' + (STORY.indexOf(def) + 1) + ' of ' + STORY.length, '#ffe11b');
  else banner('NEW ORDER', m.obj, '#2874f0', 2.5);
  Sound.mission();
}

function endMission(pass, reason) {
  const m = G.mission;
  if (!m) return;
  for (const v of m.spawned) { v.keep = false; v.missionKeep = false; if (v.driver === 'rival' || v.driver === 'reporter') v.ai = { mode: 'flee', field: hubField(v.gang === 'zipto' ? 'zipto' : v.gang === 'blinkat' ? 'blinkat' : 'instamort') }; }
  if (m.data.zones) for (const z of m.data.zones) for (const p of z.peds) p.keep = false;
  G.mission = null; G.target = null; G.zones = []; G.tokens = []; G.carrying = null;
  if (G.minWanted) { G.minWanted = 0; }
  if (pass) {
    const def = m.def;
    let reward = def.gig ? m.reward + (m.tip || 0) : def.reward;
    G.money += reward;
    Sound.pass();
    if (def.gig) {
      G.stats.rating = Math.min(5, G.stats.rating * 0.9 + (m.tip ? 5 : 4.2) * 0.1);
      banner('DELIVERED', `+${fmtMoney(reward)}${m.tip ? ' (incl. speed tip!)' : ''}`, '#80ed99', 2.5);
    } else {
      G.story++;
      banner('MISSION PASSED', '+' + fmtMoney(reward), '#80ed99', 4.5);
      if (def.outro) queueSubs([['', def.outro]]);
      addNews(`FLIP FM: Local rider completes "${def.title}". Sources say they "did not stop at a single signal".`);
      if (G.story >= STORY.length) {
        setTimeout(() => banner('THE END?', 'Story complete. The city is yours — keep delivering!', '#ffe11b', 6), 4600);
        addNews('FLIP FM: The new CEO arrives in Feb 2027. Rumour: first act is promoting a certain scooter rider.');
      }
    }
    saveGame();
  } else {
    Sound.fail();
    banner(m.def.gig ? 'ORDER FAILED' : 'MISSION FAILED', reason || '', '#ff595e', 4);
    if (m.def.gig) G.stats.rating = Math.max(1, G.stats.rating * 0.9 + 2 * 0.1);
  }
}

function updateMission(dt) {
  const m = G.mission;
  if (!m) return;
  m.t += dt;
  if (m.timer != null) {
    m.timer -= dt;
    if (m.timer <= 0) { endMission(false, m.timeoutMsg || 'Out of time!'); return; }
  }
  const r = m.def.update(m, dt);
  if (r === true) endMission(true);
  else if (typeof r === 'string') endMission(false, r);
}

// stores available for gigs (base stores + warehouses captured in mission 3)
function storePlaces() {
  return World.places.filter(p => p.type === 'store' || (p.type === 'warehouse' && G.extraStores.includes(p.id)));
}

function nearPlace(types, r) {
  const P = playerPos();
  for (const p of World.places) if (types.includes(p.type) && dist(P.x, P.y, p.x, p.y) < r) return p;
  return null;
}

// interaction prompts: gigs, chai, paint shop, hospital, story start
function updateInteractions(dt) {
  G.prompt = '';
  if (G.overlay) return;
  const P = playerPos(), pl = G.player;
  const slow = !pl.vehicle || vSpeed(pl.vehicle) < 150;
  if (!G.mission && G.story < STORY.length && slow) {
    const giver = placeById(STORY[G.story].giver);
    if (dist(P.x, P.y, giver.x, giver.y) < 55 && G.missionCd <= 0) { startMission(STORY[G.story]); return; }
  }
  G.missionCd = Math.max(0, G.missionCd - dt);
  const e = wasPressed('e') || Input.touch.interact;
  for (const s of storePlaces()) {
    if (dist(P.x, P.y, s.x, s.y) > 60) continue;
    if (pl.parcels < 12) { pl.parcels = 12; addPopup(P.x, P.y - 30, 'Parcels refilled', '#ffe11b'); }
    if (!G.mission) {
      G.prompt = 'Press E to take a delivery gig';
      if (e) { startMission(GIG, { store: s }); Tutorial.event('gig'); }
    }
    return;
  }
  const chai = nearPlace(['chai'], 60);
  if (chai) {
    G.prompt = pl.hp < pl.maxHp ? 'Press E for cutting chai (₹30, +40 HP)' : 'Chai Point — you\'re fully refreshed';
    if (e && pl.hp < pl.maxHp) {
      if (G.money >= 30) { G.money -= 30; pl.hp = Math.min(pl.maxHp, pl.hp + 40); Sound.coin(); addPopup(P.x, P.y - 30, '+40 HP ☕', '#80ed99'); }
      else addPopup(P.x, P.y - 30, 'Not enough cash', '#ff595e');
    }
    return;
  }
  const hosp = nearPlace(['hospital'], 60);
  if (hosp) {
    G.prompt = pl.hp < pl.maxHp ? 'Press E for treatment (₹100, full HP)' : 'Hospital — you\'re healthy';
    if (e && pl.hp < pl.maxHp && G.money >= 100) { G.money -= 100; pl.hp = pl.maxHp; Sound.coin(); }
    return;
  }
  const paint = nearPlace(['paint'], 70);
  if (paint && pl.vehicle) {
    const v = pl.vehicle;
    const needsCops = G.wanted > G.minWanted;
    const cost = needsCops ? 200 : 100;
    G.prompt = needsCops ? `Press E: respray & lose the cops (${fmtMoney(cost)})` : `Press E: repair vehicle (${fmtMoney(cost)})`;
    if (e) {
      if (G.money < cost) { addPopup(P.x, P.y - 30, 'Not enough cash', '#ff595e'); return; }
      G.money -= cost; v.hp = v.maxHp; v.fire = 0;
      if (needsCops) { v.color = pick(CAR_COLORS); clearWanted('Fresh paint! Cops lost you'); }
      else addPopup(P.x, P.y - 30, 'Repaired', '#80ed99');
      Sound.coin();
    }
  } else if (paint) G.prompt = 'Paint & Pray: drive a vehicle in to respray / repair';
}
