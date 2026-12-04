'use strict';
// ---------- tiny synth: no audio files needed ----------
const Sound = {
  ctx: null, on: true, master: null, eng: null, sir: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.on ? 0.35 : 0;
      this.master.connect(this.ctx.destination);
      const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0;
      o.connect(f); f.connect(g); g.connect(this.master); o.start();
      this.eng = { o, g };
      const so = this.ctx.createOscillator(), sg = this.ctx.createGain();
      so.type = 'square'; sg.gain.value = 0; so.connect(sg); sg.connect(this.master); so.start();
      this.sir = { o: so, g: sg };
    } catch (e) { this.ctx = null; }
  },
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? 0.35 : 0; return this.on; },
  tone(freq, dur, type = 'square', vol = 0.2, slide = 0) {
    if (!this.ctx || !this.on) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol = 0.3, lp = 1200) {
    if (!this.ctx || !this.on) return;
    const n = Math.floor(this.ctx.sampleRate * dur), b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = lp; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.master); s.start();
  },
  horn(v = 1) { this.tone(415, 0.28, 'square', 0.09 * v); this.tone(520, 0.28, 'square', 0.07 * v); },
  crash(f) { this.noise(0.25, Math.min(0.5, f / 600), 900); },
  explode() { this.noise(0.9, 0.7, 500); this.tone(90, 0.8, 'sawtooth', 0.3, -60); },
  punch() { this.noise(0.08, 0.4, 2000); },
  whoosh() { this.noise(0.12, 0.15, 3000); },
  coin() { this.tone(988, 0.08, 'square', 0.1); setTimeout(() => this.tone(1319, 0.15, 'square', 0.1), 70); },
  door() { this.tone(200, 0.06, 'triangle', 0.2); },
  wanted() { this.tone(660, 0.12, 'square', 0.12); setTimeout(() => this.tone(440, 0.2, 'square', 0.12), 120); },
  mission() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.15, 'triangle', 0.2), i * 110)); },
  pass() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.22), i * 130)); },
  fail() { [392, 330, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'sawtooth', 0.13), i * 180)); },
  update() {
    if (!this.ctx || !this.eng) return;
    const t = this.ctx.currentTime, v = G.player && G.player.vehicle;
    if (v && G.state === 'play' && !G.paused) {
      const st = VT[v.type], s = vSpeed(v) / st.maxSpd;
      this.eng.o.frequency.setTargetAtTime((st.two ? 85 : 50) + s * (st.two ? 250 : 150), t, 0.05);
      this.eng.g.gain.setTargetAtTime(0.04 + s * 0.06, t, 0.1);
    } else this.eng.g.gain.setTargetAtTime(0, t, 0.1);
    let near = false;
    if (G.state === 'play' && !G.paused) {
      if (G.wanted > 0) for (const pv of G.vehicles) if (pv.driver === 'police' && !pv.kin && dist(pv.x, pv.y, G.player.x, G.player.y) < 700) { near = true; break; }
      if (v && v.type === 'police' && v.sirenOn) near = true;
    }
    if (near) { this.sir.o.frequency.setTargetAtTime(Math.floor(G.time * 2.5) % 2 ? 950 : 700, t, 0.02); this.sir.g.gain.setTargetAtTime(0.03, t, 0.1); }
    else this.sir.g.gain.setTargetAtTime(0, t, 0.1);
  },
};
