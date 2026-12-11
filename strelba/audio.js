// Звук: всё синтезируется на лету, без файлов
let ac = null, master = null, noise = null, vol = .6;
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = vol; master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  } catch (e) { ac = null; }
}
export function setVolume(v) { vol = v; if (master) master.gain.value = v; }
function out(pan) {
  const g = ac.createGain();
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(p); p.connect(master); }
  else g.connect(master);
  return g;
}
const SHOT = {
  pistol: { dur: .13, f: 2600, g: .5, boom: 150 },
  smg:    { dur: .1,  f: 3200, g: .4, boom: 130 },
  rifle:  { dur: .17, f: 2200, g: .6, boom: 110 },
  sniper: { dur: .45, f: 1500, g: .9, boom: 70 },
  heavy:  { dur: .22, f: 1900, g: .75, boom: 95 },
  shotgun:{ dur: .3,  f: 1300, g: .9, boom: 80 },
  lmg:    { dur: .15, f: 2000, g: .65, boom: 100 },
};
export function shot(kind, dist = 0, pan = 0) {
  if (!ac) return;
  const s = SHOT[kind] || SHOT.pistol, t = ac.currentTime, att = 1 / (1 + dist / 10);
  if (att < .02) return;
  const o = out(pan);
  const src = ac.createBufferSource(); src.buffer = noise;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = s.f / (1 + dist / 25);
  const g = ac.createGain(); g.gain.setValueAtTime(s.g * att, t); g.gain.exponentialRampToValueAtTime(.001, t + s.dur * (1 + dist / 40));
  src.connect(lp); lp.connect(g); g.connect(o); src.start(t, Math.random() * .5); src.stop(t + s.dur * 2);
  const os = ac.createOscillator(), og = ac.createGain();
  os.frequency.setValueAtTime(s.boom, t); os.frequency.exponentialRampToValueAtTime(35, t + s.dur);
  og.gain.setValueAtTime(s.g * .8 * att, t); og.gain.exponentialRampToValueAtTime(.001, t + s.dur);
  os.connect(og); og.connect(o); os.start(t); os.stop(t + s.dur + .05);
}
export function beep(f = 880, d = .08, g = .2, type = 'square') {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), gg = ac.createGain();
  o.type = type; o.frequency.value = f; gg.gain.setValueAtTime(g, t); gg.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(gg); gg.connect(master); o.start(t); o.stop(t + d + .02);
}
export const hitTick = head => { beep(head ? 1500 : 1100, .06, head ? .25 : .15, 'triangle'); if (head) setTimeout(() => beep(2000, .08, .18, 'sine'), 40); };
export function step(dist = 0, pan = 0) {
  if (!ac) return;
  const att = .22 / (1 + dist / 4); if (att < .01) return;
  const t = ac.currentTime, src = ac.createBufferSource(); src.buffer = noise;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300 + Math.random() * 200;
  const g = ac.createGain(); g.gain.setValueAtTime(att, t); g.gain.exponentialRampToValueAtTime(.001, t + .09);
  src.connect(bp); bp.connect(g); g.connect(out(pan)); src.start(t, Math.random() * .8); src.stop(t + .1);
}
export function reloadSnd() { beep(320, .05, .12, 'square'); setTimeout(() => beep(240, .06, .12, 'square'), 350); }
export function hurt() { beep(160, .18, .25, 'sawtooth'); }
export function roundStart() { beep(660, .12, .15, 'triangle'); setTimeout(() => beep(990, .18, .15, 'triangle'), 140); }
export function roundEnd(win) { const n = win ? [523, 659, 784] : [392, 330, 262]; n.forEach((f, i) => setTimeout(() => beep(f, .2, .15, 'triangle'), i * 150)); }
function noiseBurst({ dur, f, type = 'lowpass', g = .5, dist = 0, pan = 0, q = 1, sweep = null }) {
  if (!ac) return;
  const att = 1 / (1 + dist / 12); if (att < .02) return;
  const t = ac.currentTime, src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (sweep) fl.frequency.exponentialRampToValueAtTime(sweep, t + dur);
  const gg = ac.createGain(); gg.gain.setValueAtTime(g * att, t); gg.gain.exponentialRampToValueAtTime(.001, t + dur);
  src.connect(fl); fl.connect(gg); gg.connect(out(pan)); src.start(t, Math.random() * .3); src.stop(t + dur + .05);
}
export function knife(hit) { noiseBurst({ dur: .16, f: 2500, type: 'bandpass', g: .35, q: 2, sweep: 700 }); if (hit) setTimeout(() => noiseBurst({ dur: .1, f: 400, g: .5 }), 60); }
export function explode(dist = 0, pan = 0) {
  noiseBurst({ dur: 1.2, f: 900, g: 1, dist, pan, sweep: 80 });
  if (!ac) return; const t = ac.currentTime, att = 1 / (1 + dist / 12), o = ac.createOscillator(), og = ac.createGain();
  o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(25, t + .8); og.gain.setValueAtTime(.9 * att, t); og.gain.exponentialRampToValueAtTime(.001, t + .9);
  o.connect(og); og.connect(out(pan)); o.start(t); o.stop(t + 1);
}
export function bang(dist = 0, pan = 0) { noiseBurst({ dur: .5, f: 4000, g: .9, dist, pan, sweep: 300 }); }
export function ring(sec) { if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = 3200; g.gain.setValueAtTime(.08, t); g.gain.exponentialRampToValueAtTime(.001, t + sec); o.connect(g); g.connect(master); o.start(t); o.stop(t + sec); }
export function hiss(dist = 0, pan = 0) { noiseBurst({ dur: 2.5, f: 3000, type: 'highpass', g: .25, dist, pan }); }
export function clink(dist = 0, pan = 0) { noiseBurst({ dur: .05, f: 3500, type: 'bandpass', g: .3, dist, pan, q: 6 }); }
export function pin() { beep(2400, .03, .08, 'square'); setTimeout(() => beep(1800, .04, .06, 'square'), 60); }
export function fireBurst(dist = 0, pan = 0) { noiseBurst({ dur: 1.2, f: 900, type: 'lowpass', g: .35, dist, pan }); }
export function glass(dist = 0, pan = 0) { noiseBurst({ dur: .25, f: 5000, type: 'highpass', g: .4, dist, pan }); }
export function bombBeep(dist = 0) { if (dist > 45) return; beep(1900, .06, .16 * Math.max(.2, 1 - dist / 45), 'square'); }
export function plantTick() { beep(1200, .04, .1, 'square'); }
export function bigBoom(dist = 0, pan = 0) { noiseBurst({ dur: 2.2, f: 220, g: 1.3, dist: dist * .4, pan }); setTimeout(() => noiseBurst({ dur: 1.4, f: 90, g: 1, dist: dist * .4, pan }), 120); }
export function radio() { beep(1400, .03, .08, 'square'); setTimeout(() => beep(900, .05, .06, 'square'), 50); }
export function caseTick() { beep(1000 + Math.random() * 200, .025, .08, 'triangle'); }
export function caseWin(t = 1) { [523, 659, 784, 1047].slice(0, 2 + t).forEach((f, i) => setTimeout(() => beep(f, .2, .16, 'triangle'), i * 110)); }
export function crack(dist = 0, pan = 0) { noiseBurst({ dur: .22, f: 700, type: 'bandpass', g: .6, q: 1.5, dist, pan }); setTimeout(() => noiseBurst({ dur: .12, f: 1800, type: 'bandpass', g: .3, q: 3, dist, pan }), 40); }
export function shell() { beep(3600 + Math.random() * 900, .02, .025, 'triangle'); }
