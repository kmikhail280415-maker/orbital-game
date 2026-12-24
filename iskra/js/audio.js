// Music loops (seamless) + pooled sound effects from a single sprite.
export class Sound {
  constructor() { this.vm = .7; this.vs = .8; this.last = {}; this.cur = null; this.want = null; this.b = {}; }
  init(bufs, meta) { this.raw = bufs; this.meta = meta; }
  unlock() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume().catch(() => { }); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C || !this.raw) return;
    const c = this.c = new C(), k = c.createDynamicsCompressor(); k.threshold.value = -14; k.ratio.value = 5; k.connect(c.destination);
    this.gm = c.createGain(); this.gs = c.createGain(); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 20000; this.gm.connect(this.lp).connect(k); this.gs.connect(k); this.vol(this.vm, this.vs);
    for (const [n, b] of Object.entries(this.raw)) c.decodeAudioData(b.slice(0), d => { this.b[n] = d; if (this.want?.[0] === n) this.music(...this.want); }, () => { });
    this.raw = null; c.resume?.();
  }
  /** add a music track after the start */
  add(n, buf) { if (this.b[n] || this.raw?.[n]) return; if (this.c) this.c.decodeAudioData(buf.slice(0), d => { this.b[n] = d; if (this.want?.[0] === n) this.music(...this.want); }, () => { }); else if (this.raw) this.raw[n] = buf; }
  has(n) { return !!(this.b[n] || this.raw?.[n]); }
  vol(m, s) { this.vm = m; this.vs = s; if (this.c) { this.gm.gain.setTargetAtTime(m * m * .62, this.c.currentTime, .05); this.gs.gain.setTargetAtTime(s * s * .9, this.c.currentTime, .05); } }
  muffle(on) { if (this.c) this.lp.frequency.setTargetAtTime(on ? 520 : 20000, this.c.currentTime, .15); }
  music(n, rate = 1, fade = 1.6) {
    if (!n.endsWith('.mp3')) n += '.mp3'; // buffers and loop points are keyed by file name
    this.want = [n, rate, fade]; if (!this.c || !this.b[n]) return; if (this.cur && this.cur.n === n && this.cur.rate === rate) return;
    const c = this.c, t = c.currentTime, [st, len] = this.meta.loops[n];
    if (this.cur) { const o = this.cur; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, fade / 3); o.s.stop(t + fade * 2); }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.b[n]; s.loop = true; s.loopStart = st; s.loopEnd = st + len; s.playbackRate.value = rate; g.gain.value = 0; g.gain.setTargetAtTime(1, t, fade / 3); s.connect(g).connect(this.gm); s.start(t, st); this.cur = { n, s, g, rate };
  }
  play(n, { v = 1, r = 1, p = 0, gap = .03 } = {}) {
    const c = this.c, b = this.b['sfx.mp3'], m = this.meta?.sfx[n]; if (!c || !b || !m || c.state !== 'running') return; const t = c.currentTime; if (t - (this.last[n] || -9) < gap) return; this.last[n] = t;
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.value = v; s.connect(g); if (c.createStereoPanner && p) { const q = c.createStereoPanner(); q.pan.value = Math.max(-1, Math.min(1, p)); g.connect(q).connect(this.gs); } else g.connect(this.gs); s.start(t, m[0], m[1]);
  }
  pause(on) { if (this.c) on ? this.c.suspend() : this.c.resume(); }
}
