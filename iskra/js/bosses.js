// Three grand encounters: the sea serpent, the forge heart and the jellyfish queen.
// Each returns overrides for the shared boss body in game.js.
import * as THREE from 'three';
import { V3, col, clamp, lerp, smooth, damp } from './gfx.js';
import { M, rnd } from './fx.js';
import { SEA, jellyGeo, jellyMat } from './worlds.js';
import { KINDS2 } from './bosses2.js';
import { KINDS3 } from './bosses3.js';
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), TAU = Math.PI * 2, A = V3(), B = V3(), Q = V3();

export const KINDS = {
  ...KINDS2, ...KINDS3,
  levi(g, lv, mk) {
    const N = 17, head = mk('levi_head', 2.5, '#ffb45c'), seg = Array.from({ length: N }, (_, i) => mk('levi_seg', 2.55 * Math.pow(1 - i / (N + 5), .85), '#ffb45c')); const H = [], O = seg.map(() => ({ y: 0 }));
    return {
      K: 1, hp: 4700, r: 7.6, name: 'Левиафан', start: V3(-20, -34, -150),
      L: [['fan', 'spit', 'lunge'], ['lunge', 'beam', 'spit', 'radial'], ['lunge', 'sweep', 'spit', 'lunge2', 'heavy']],
      test(q, z0, z1) { const h = this.p; if (z0 < h.z + 11 && z1 > h.z - 13 && Math.hypot(q.p.x - h.x, q.p.y - h.y) < 7.6) return this.mouth > .4 ? 1.35 : 1; for (const s of seg) { const p = s.position; if (p.y > SEA - 2 && Math.abs((z0 + z1) / 2 - p.z) < 6 && Math.hypot(q.p.x - p.x, q.p.y - p.y) < 3.2 * s.scale.x / 1.6) return .4; } return 0; },
      move(dt) {
        const t = this.t, X = g.AX(), Y = g.AY(), p = this.p; this.mouth = damp(this.mouth || 0, this.at < .7 || this.spitT > 0 ? 1 : .15, 6, dt); this.spitT = (this.spitT || 0) - dt;
        if (!this.live) { this.dy = (this.dy || 0) + dt; p.y = damp(p.y, 6 + Math.sin(t * 9) * 1.4, 1.2, dt); p.x += Math.sin(t * 5) * dt * 9; }
        else if (this.lun > 0) {
          this.lun += dt / 3.1; const u = this.lun; if (u < .28) { p.y = damp(p.y, -34, 3.4, dt); p.z -= 40 * dt; if (u + dt / 3.1 >= .28) { p.set(this.lx * 1.0, -34, -118); H.length = 0; } g.fx.spr(A.set(this.lx, SEA + .6, -64), 7 + Math.sin(t * 30) * 1.5, '#ff6a3a', 1.4, M.RING, .2); }
          else { const k = (u - .28) / .72; p.set(lerp(this.lx, this.lx * .2, k), -34 + 47 * Math.sin(Math.PI * Math.pow(k, .82)), lerp(-118, 34, k)); if (Math.abs(p.z) < 5 && g.p.inv <= 0 && Math.hypot(p.x - g.p.x, p.y - g.p.y) < 7.4) g.hurt(30, p); }
          if (u >= 1) { this.lun = 0; p.set(R(-1, 1) * 20, -40, -170); H.length = 0; if (this.again) { this.again = 0; this.dive(); } }
        } else { A.set(Math.sin(t * .47) * X * 1.15, -1.5 + Math.sin(t * .83) * 7.2, -82 + Math.sin(t * .31) * 13); p.lerp(A, 1 - Math.exp(-dt * (this.t < 3 ? 1.9 : 1.25))); }
        // the body follows the path of the head
        const jump = this.lun > .28; for (const h of H) { if (!jump) { h.z -= 27 * dt; h.y -= 1.6 * dt; } } const h0 = H[0]; if (!h0 || h0.distanceTo(p) > .5) H.unshift(p.clone()); if (H.length > 520) H.pop();
        head.position.copy(p).sub(this.root.position); let need = 10, prev = p, acc = 0, j = 0; Q.copy(p);
        for (let i = 0; i < N; i++) {
          const s = seg[i]; while (j < H.length) { const d = Q.distanceTo(H[j]); if (acc + d >= need) { Q.lerp(H[j], (need - acc) / Math.max(d, 1e-4)); acc = need; break; } acc += d; Q.copy(H[j]); j++; } if (j >= H.length) { const e = H.length ? H.at(-1) : p; Q.set(e.x, e.y - (need - acc) * .45, e.z - (need - acc) * .9); acc = need; s.position.copy(Q); } else s.position.copy(Q);
          s.lookAt(A.copy(Q).multiplyScalar(2).sub(prev)); const wy = O[i].y; if ((wy - SEA) * (Q.y - SEA) < 0 && Math.random() < .8 && Q.z > -190) g.world.splash(Q, s.scale.x * .7); O[i].y = Q.y; prev = s.position; need += 4.7 * s.scale.x / 1.5; s.visible = true;
        }
        for (const s of seg) s.position.sub(this.root.position); if ((this.oy - SEA) * (p.y - SEA) < 0) { g.world.splash(p, 2.4); g.snd.play('splash', { v: .9 }); g.shake = Math.max(g.shake, .4); } this.oy = p.y;
        const s0 = seg[0]; if (this.lun > .28 || !this.live) head.lookAt(A.copy(s0.position).add(this.root.position)); else { head.rotation.set(0, 0, 0); head.lookAt(A.set(p.x + (p.x - g.p.x) * .55 - this.vel.x * .22, p.y + (p.y - g.p.y) * .45 - this.vel.y * .3, p.z - 40)); }
        B.set(0, -.6, -10.2).applyQuaternion(head.quaternion).add(p); g.fx.spr(B, 3.4 + this.mouth * 3.6, '#ffa050', .5 + this.mouth * 1.5); this.root.position.set(0, 0, 0);
      },
      dive() { this.lun = .001; this.lx = clamp(g.p.x + R(-3, 3), -g.AX(), g.AX()); g.ui.toast('Ныряет! Уходи в сторону'); g.snd.play('roar', { v: .9 }); },
      muz() { return B.set(0, -.8, -11.4).applyQuaternion(head.quaternion).add(this.p).clone(); },
      att: {
        lunge(b) { b.dive(); return 3.6; }, lunge2(b) { b.again = 1; b.dive(); return 6.9; },
        spit(b, pace) { b.spitT = 1.8; for (let i = 0; i < 5; i++) g.later(i * .3, () => { if (!b.live || b.lun) return; const m = b.muz(); for (const o of [-1, 0, 1]) { const d = g.aimAt(m, 60, .5, 2); d.x += o * .07; g.shoot(m, d.normalize(), 60, { r: .85, dmg: 13, c: '#ffb050' }); } g.snd.play('elaser', { v: .8, r: .6 }); }); return 2.9 * pace; }
      },
      cam(t, P, L) { P.set(-22 + t * 5, SEA + 2.6 + t * 1.1, this.p.z + 46 - t * 1.5); L.copy(this.p).add(A.set(0, 1, 0)); return 52; },
      gone() { seg.forEach((s, i) => g.later(i * .055, () => { })); for (let i = 0; i < N; i += 2) { const q = seg[i].position.clone(); g.later(i * .05, () => { g.fx.boom(q, R(5, 9), { dur: 1.4, shock: i % 4 === 0 }); g.world.splash(q, 1.6); }); } }
    };
  },

  core(g, lv, mk) {
    const K = 1.55, heart = mk('core', 1.0, '#ff8a3a'), sh = Array.from({ length: 6 }, (_, i) => { const m = mk('shell', 1, '#ff7a30'); return { m, a: i / 6 * TAU, hp: 1, fl: 0, r: 0 }; }); let spin = 0;
    return {
      K, hp: 3700, r: 5.4 * K, name: 'Сердце Кузни', start: V3(0, 0, -260), z: -80,
      L: [['radial', 'wall', 'burst'], ['wall', 'spin', 'beam', 'radial2'], ['cage', 'wall', 'spin', 'heavy', 'sweep']],
      test(q, z0, z1) {
        const p = this.p; if (z0 > p.z + 6.6 * K) return 0; const dx = (q.p.x - p.x) / K, dy = (q.p.y - p.y) / K; if (dx * dx + dy * dy > 38) return 0;
        for (const s of sh) if (s.hp > 0) { const a = Math.atan2(Math.sin(s.a + spin), Math.cos(s.a + spin)); if (Math.abs(a) < 1.35 && Math.abs(dx - Math.sin(a) * 5.4) < 2.9 * Math.max(.35, Math.cos(a)) && Math.abs(dy) < 5) { s.hp -= q.dmg / (this.max * .055); s.fl = 1; if (s.hp <= 0) { s.v = V3(Math.sin(a) * 16, R(-6, 6), 20); g.fx.boom(q.p, 6, { debris: 12 }); g.snd.play('boom2', { v: .9, r: .8 }); g.shake = .6; g.addScore(600); if (!sh.some(x => x.hp > 0)) { g.ui.say('Броня сорвана! Бей в сердце!'); g.slow = .4; } } return .18; } }
        if (dx * dx + dy * dy > 13) return 0; return sh.some(x => x.hp > 0) ? 1 : 1.35;
      },
      move(dt) {
        const t = this.t, p = this.p, bare = !sh.some(x => x.hp > 0); spin += dt * (.42 + this.ph * .25) * (this.live ? 1 : 3); A.set(Math.sin(t * .5) * g.AX() * .42, Math.sin(t * .71) * g.AY() * .34, this.z + Math.sin(t * .3) * 5); if (this.live) p.lerp(A, 1 - Math.exp(-dt * 1.4)); else { p.x += Math.sin(t * 40) * dt * 6; } heart.rotation.y = -spin * .6; heart.rotation.x = Math.sin(t * .4) * .25; const op = 1 + .10 * Math.max(0, Math.sin(t * .9)) + (this.at < .6 ? .16 : 0);
        for (const s of sh) { s.fl = damp(s.fl, 0, 9, dt); const u = s.m.material.userData.u; u.uFlash.value = s.fl * .25; u.uHeat.value = (1 - Math.max(0, s.hp)) * .8; if (s.hp > 0 && this.live) { s.m.position.set(Math.sin(s.a + spin) * (op - 1) * 6, 0, Math.cos(s.a + spin) * (op - 1) * 6); s.m.rotation.set(0, s.a + spin + Math.PI, 0); } else { s.v ||= V3(Math.sin(s.a + spin) * 14, R(-9, 9), Math.cos(s.a + spin) * 14); s.m.position.addScaledVector(s.v, dt / K); s.m.rotation.x += dt * 2; s.m.rotation.z += dt * 1.4; if (s.m.position.length() > 70) s.m.visible = false; } }
        g.fx.spr(A.copy(p), K * (5.2 + Math.sin(t * 7) * .3) * (bare ? 1.5 : 1.1), '#ff7a28', bare ? .85 : .5); if (Math.random() < dt * 30) { rnd(A); g.fx.part(p.x, p.y, p.z, A.x * 22, A.y * 22, A.z * 22, 1, .22, .05, '#ff9a40', 3, 1.5, 1); }
      },
      muz(i) { return V3(this.p.x + (i ? Math.cos(i * 2.1) * 4 : 0), this.p.y + (i ? Math.sin(i * 2.1) * 4 : 0), this.p.z + 6.4 * K); },
      att: { wall(b, pace) { const n = 2 + b.ph; for (let w = 0; w < n; w++) g.later(w * 1.15, () => { if (!b.live) return; const X = g.AX(), Y = g.AY(), hx = clamp(g.p.x + R(-7, 7), -X * .75, X * .75), hy = clamp(g.p.y + R(-5, 5), -Y * .7, Y * .7), port = X < 9, nx = port ? 5 : 8, ny = port ? 7 : 5; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = (i / (nx - 1) * 2 - 1) * X * 1.1, y = (j / (ny - 1) * 2 - 1) * Y * 1.1; if (Math.hypot(x - hx, (y - hy) * 1.1) < 5.6) continue; const f = b.muz(0); g.shoot(f, V3(x, y, 0).sub(f).normalize(), 46, { r: .72, dmg: 14, c: '#ff8a3a' }); } g.snd.play('elaser', { v: 1, r: .5 }); }); return (1.6 + n * .95) * pace; } },
      cam(t, P, L) { const a = -1.0 + t * .42; P.set(this.p.x + Math.sin(a) * 30, this.p.y - 5 + t * 2.6, this.p.z + Math.cos(a) * 30); L.copy(this.p); return 50; }
    };
  },

  medusa(g, lv, mk, root) {
    const K = 7.2, m = new THREE.Mesh(jellyGeo(27, 6.2), jellyMat('#4dffdc', '#b45aff', .55)); m.frustumCulled = false; m.scale.setScalar(K); m.renderOrder = 8; root.add(m); const u = m.material.userData.u; u.uPh.value = 0;
    return {
      K: 1, hp: 3500, r: 7.4, name: 'Королева медуз', start: V3(0, 46, -170), z: -78, parts: [m],
      L: [['petal', 'radial', 'brood'], ['petal', 'whip', 'radial2', 'brood'], ['petal2', 'whip', 'spin', 'heavy', 'brood']],
      test(q, z0) { const p = this.p, dx = q.p.x - p.x, dy = q.p.y - p.y; if (z0 > p.z + 7) return 0; if (dy > -1 && dx * dx + dy * dy < 62) return 1.15; return dy <= -1 && dy > -24 && Math.abs(dx) < 5 ? .55 : 0; },
      move(dt) {
        const t = this.t, p = this.p, w = t * 2.3; u.uT.value = t; u.uHeat.value = Math.max(0, .7 - this.hp / this.max); const push = Math.max(0, Math.sin(w + .6)); A.set(Math.sin(t * .38) * g.AX() * .6, 5 + Math.sin(t * .55) * 5 + push * 1.5, this.z + Math.sin(t * .27) * 9); if (this.live) p.lerp(A, 1 - Math.exp(-dt * 1.25)); else { p.y += dt * 2.4; m.scale.setScalar(K * (1 + this.dt * .10 + .03 * Math.sin(t * 40))); }
        m.rotation.set(.42 + Math.sin(t * .5) * .1, t * .15, -this.vel.x * .02); A.set(p.x, p.y + 2, p.z); g.fx.spr(A, 15 + Math.sin(w) * 2, '#5affdc', .16 + (this.at < .5 ? .3 : 0)); if (Math.random() < dt * 22) { rnd(A); g.fx.part(p.x + A.x * 7, p.y + A.y * 7, p.z + A.z * 7, A.x * 3, A.y * 3 - 2, 0, 1.8, .26, .05, '#a8ffe9', 2.6, .4, 0); }
      },
      flash(k) { u.uFlash.value = k * .5; },
      muz(i) { const a = i * 1.9; return V3(this.p.x + (i ? Math.cos(a) * 6 : 0), this.p.y + (i ? Math.sin(a) * 2 : 2), this.p.z + 7); },
      att: {
        petal(b, pace) { for (let k = 0; k < 3; k++) g.later(k * .7, () => { if (!b.live) return; const f = b.muz(0), d = g.aimAt(f, 48, .2); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU + k * .3, r = .06 + .15 * Math.abs(Math.cos(a * 2.5)); g.shoot(f, V3(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r, d.z).normalize(), 48, { r: .55, c: i % 2 ? '#54ffe0' : '#c06bff' }); } g.snd.play('elaser', { v: .9, r: 1.3 }); }); return 3.1 * pace; },
        petal2(b, pace) { const t = b.att.petal(b, pace); g.later(1, () => b.live && g.radial(b.muz(0), 14, 40, 0, { rad: .28, r: .6, c: '#ffd08a' })); return t + .5; },
        whip(b, pace) { const X = g.AX(), Y = g.AY(), s = Math.random() < .5 ? 1 : -1; for (let i = 0; i < 3; i++) g.later(i * .55, () => b.live && g.laser(b.muz(i + 1), V3(s * (-X * 1.1 + i * 2), (i - 1) * Y * .62, 0), { follow: () => b.muz(i + 1), c: '#8affea', warn: 1.05, on: 1.5, vx: s * X * 1.15, w: 1.0, dmg: 22 })); return 3.8 * pace; },
        brood(b, pace) { for (let i = 0; i < 3 + b.ph; i++) g.foe('jelly', { p: b.p.clone().add(V3(R(-6, 6), R(-8, 0), 4)), h: V3(R(-1, 1) * g.AX(), R(-.8, .8) * g.AY(), -R(40, 62)), sh: R(2, 4), ph: R(TAU), dur: 15 }); return 2.4 * pace; }
      },
      cam(t, P, L) { P.set(this.p.x + 17 - t * 5, this.p.y - 21 + t * 3.4, this.p.z + 33); L.copy(this.p).add(A.set(0, -3, 0)); return 54; }
    };
  }
};
