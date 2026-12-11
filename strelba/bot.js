// Искусственный интеллект ботов
import { rayWorld, findPath, walkable, moveCircle, SITES, SITE_CENTER, MID, center, toCell, solid } from './map.js';
import { WEAPONS } from './weapons.js';
import { RADIUS, eyeH, dirOf, smokeBlocks } from './sim.js';

// react — время реакции, turn — скорость поворота, err — разброс прицела, head — доля выстрелов в голову,
// fov — угол зрения, dist — дальность обнаружения, dmg — множитель урона по живым игрокам, settle — сколько секунд доводится прицел
export const DIFF = {
  novice: { react: 1.4,  turn: 1.6, err: .12,  head: 0,   fov: .75, strafe: 0,  dist: 35, dmg: .5,  settle: 1.6, tap: 2.4 },
  easy:   { react: 1.05, turn: 2.3, err: .085, head: .05, fov: .85, strafe: 0,  dist: 45, dmg: .7,  settle: 1.2, tap: 1.8 },
  normal: { react: .65,  turn: 4,   err: .05,  head: .15, fov: 1.0, strafe: .5, dist: 65, dmg: .85, settle: .8,  tap: 1.3 },
  hard:   { react: .32,  turn: 7.5, err: .022, head: .38, fov: 1.25, strafe: 1, dist: 85, dmg: 1,   settle: .45, tap: 1 },
};
const pick = a => a[Math.random() * a.length | 0];
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const angN = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const yawTo = (dx, dz) => Math.atan2(-dx, -dz);

function buyFor(g, p) {
  if (!p.prim) {
    // Боты чаще берут винтовки, иногда — что-то необычное
    const W8 = { rifle: 6, vihr: 5, g36: 3, scar: 2, sniper: 1.2, dmr: .8, lmg: .5, p90: 1.5, aks74u: 1.5, smg: 2, uzi: 1.5, shotgun: 1, saiga: .8 };
    const rich = p.money >= 2400 + 650;
    const opts = Object.keys(W8).filter(k => WEAPONS[k].price <= p.money - (rich ? 650 : 0) && (!rich || WEAPONS[k].price >= 2000));
    if (opts.length && (rich || Math.random() < .7)) {
      let sum = opts.reduce((a, k) => a + W8[k], 0), r = Math.random() * sum;
      for (const k of opts) { r -= W8[k]; if (r <= 0) { g.buy(p, k); break; } }
    } else if (p.money >= 700 && p.sec === 'pistol' && Math.random() < .4) g.buy(p, pick(['kobra', 'fiveseven', 'beretta']));
  }
  if (p.ar < 100 && p.money >= 650) g.buy(p, 'armor');
  // Гранаты: атака любит дым и флешки, защита — осколочные
  if (p.money >= 300 && Math.random() < .55) g.buy(p, p.team === 0 ? pick(['smoke', 'flash', 'flash', 'he']) : pick(['he', 'he', 'flash']));
}
// Бросок по навесной траектории в точку (tx, tz)
function botThrow(g, p, type, tx, tz) {
  const dx = tx - p.x, dz = tz - p.z, D = Math.max(2, Math.hypot(dx, dz)), th = .62;
  const sp = Math.max(6, Math.min(21, Math.sqrt(D * 15 / Math.sin(2 * th)) * 1.05));
  p.cur = 'nade'; p.nt = type;
  const ok = g.throwNade(p, type, [p.x + dx / D * .4, eyeH(p), p.z + dz / D * .4], [dx / D * Math.cos(th) * sp, Math.sin(th) * sp, dz / D * Math.cos(th) * sp]);
  p.cur = p.prim ? 'primary' : 'pistol';
  if (ok) p.ai.threwT = g.time;
  return ok;
}
const haveNade = (p, t) => (t === 'he' ? p.nh : t === 'flash' ? p.nf : p.ns) > 0;
function refill(p) {
  const w = WEAPONS[g_wkey(p)];
  p.ai.mag = w.mag; p.ai.res = w.res;
}
export function botRoundStart(g, p, idx) {
  buyFor(g, p);
  p.cur = p.prim ? 'primary' : 'pistol';
  p.ai = { path: null, pi: 0, goal: null, hold: false, holdYaw: p.yaw, tgt: null, vis: false, react: 0, last: null, lastT: -99,
    strafe: 1, strafeT: 0, fire: 0, reload: 0, think: Math.random() * .2, chk: 1, cx: p.x, cz: p.z, alert: null, aimY: p.yaw, aimP: 0, head: false, site: null, waitT: Math.random() * 1.5 };
  refill(p);
  if (p.team === 0) {
    const s = idx === 4 ? (g.plan === 'a' ? 'b' : 'a') : g.plan;
    p.ai.site = s; setGoal(p, pick(SITES[s]));
  } else {
    const role = ['a', 'b', 'a', 'b', 'm'][idx % 5];
    p.ai.site = role === 'm' ? null : role;
    setGoal(p, role === 'm' ? pick(MID) : pick(SITES[role]));
  }
}
function setGoal(p, cell) {
  const ai = p.ai; ai.goal = cell; ai.hold = false;
  ai.path = findPath(p.x, p.z, cell[0], cell[1]); ai.pi = 0;
}
// Слух: выстрел рядом настораживает ботов другой команды
export function botHear(g, s) {
  for (const b of g.players.values()) {
    if (!b.bot || !b.alive || b.team === s.team || !b.ai) continue;
    if (Math.hypot(b.x - s.x, b.z - s.z) < 34) b.ai.alert = { x: s.x, z: s.z, t: g.time };
  }
}
function canSee(g, p, x, y, z) {
  const ey = eyeH(p), dx = x - p.x, dy = y - ey, dz = z - p.z, L = Math.hypot(dx, dy, dz);
  if (rayWorld(p.x, ey, p.z, dx / L, dy / L, dz / L, L) < L - .05) return false;
  return !(g.smokes.length && smokeBlocks(g.smokes, p.x, ey, p.z, x, y, z));
}
function sense(g, p, D) {
  const ai = p.ai; let best = null, bd = 1e9, bestHeadOnly = false;
  for (const e of g.players.values()) {
    if (!e.alive || e.team === p.team) continue;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (d > D.dist || d > bd) continue;
    const aware = d < 6 || Math.abs(angN(yawTo(dx, dz) - p.yaw)) < D.fov || ai.tgt === e.id;
    if (!aware) continue;
    const chest = canSee(g, p, e.x, e.cr ? .75 : 1.15, e.z), head = canSee(g, p, e.x, e.cr ? 1.16 : 1.62, e.z);
    if (!chest && !head) continue;
    best = e; bd = d; bestHeadOnly = !chest;
  }
  if (best) {
    if (ai.tgt !== best.id || !ai.vis) {
      const posture = ai.hold && p.team === 1 ? .6 : p.team === 0 ? 1.15 : 1;   // защитник на позиции уже держит угол
      ai.react = D.react * (.75 + Math.random() * .6) * (ai.tgt === best.id ? .5 : 1) * posture; ai.head = Math.random() < D.head;
      if (ai.tgt !== best.id) ai.track = 0;
    }
    ai.tgt = best.id; ai.vis = true; ai.last = { x: best.x, z: best.z }; ai.lastT = g.time;
    g.callout[p.team] = { x: best.x, z: best.z, t: g.time };
    if (bestHeadOnly) ai.head = true;
  } else ai.vis = false;
}
export function updateBot(g, p, dt) {
  const ai = p.ai; if (!ai) return;
  const D = DIFF[g.diff] || DIFF.normal;
  if (g.ph === 'end') { p.mv = 0; return; }
  const wkey = g_wkey(p), W = WEAPONS[wkey];
  ai.think -= dt; ai.fire -= dt; ai.react -= dt;
  const blind = ai.blind && g.time < ai.blind;
  if (ai.think <= 0) { ai.think = .1 + Math.random() * .05; if (blind) { ai.vis = false; } else sense(g, p, D); }
  if (blind) { ai.aimY += Math.sin(g.time * 3 + p.x) * dt * 1.5; p.yaw = ai.aimY; p.mv = 0; return; }   // ослеплён: стоит и крутит головой
  // Гранаты: не чаще раза в 8 секунд
  if (!ai.vis && g.ph === 'live' && g.time - (ai.threwT || -99) > 8 && Math.random() < dt * 1.5) {
    const co = g.callout[p.team];
    if (p.team === 0 && ai.site) {
      const c = SITE_CENTER[ai.site], d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d > 9 && d < 22) { const t = ['smoke', 'flash', 'he'].find(k => haveNade(p, k)); if (t) botThrow(g, p, t, c.x + (Math.random() - .5) * 4, c.z + (Math.random() - .5) * 4); }
    } else if (co && g.time - co.t < 3) {
      const d = Math.hypot(co.x - p.x, co.z - p.z);
      if (d > 7 && d < 24) { const t = ['he', 'flash'].find(k => haveNade(p, k)); if (t) botThrow(g, p, t, co.x, co.z); }
    }
  }
  if (ai.reload > 0) { ai.reload -= dt; if (ai.reload <= 0) { const need = W.mag - ai.mag, take = Math.min(need, ai.res); ai.mag += take; ai.res -= take; } }
  if (ai.waitT > 0) ai.waitT -= dt;
  const t = ai.tgt && g.players.get(ai.tgt);
  let wantYaw = ai.aimY, wantPitch = 0, mx = 0, mz = 0, speed = 4.6, fighting = false;
  // Защита стягивается к точке, которую захватывают
  if (p.team === 1 && !ai.vis) for (const s of ['a', 'b']) if (g.cap[s] > .05 && ai.site !== s) { ai.site = s; setGoal(p, pick(SITES[s])); }
  // Доклады союзников: противник замечен у точки — стягиваемся туда
  const co = g.callout[p.team];
  if (co && !ai.vis && g.time - co.t < 5) {
    let s = null, bd = 26;
    for (const k of ['a', 'b']) { const d = Math.hypot(co.x - SITE_CENTER[k].x, co.z - SITE_CENTER[k].z); if (d < bd) { bd = d; s = k; } }
    if (s && ai.site !== s && (p.team === 1 || Math.random() < .5)) { ai.site = s; setGoal(p, pick(SITES[s])); }
  }
  if (t && t.alive && ai.vis) {
    fighting = true; ai.track = (ai.track || 0) + dt;
    const ty = ai.head ? (t.cr ? 1.16 : 1.62) : (t.cr ? .75 : 1.1);
    const dx = t.x - p.x, dz = t.z - p.z, dh = Math.hypot(dx, dz);
    wantYaw = yawTo(dx, dz); wantPitch = Math.atan2(ty - eyeH(p), dh);
    if (D.strafe > 0 && wkey !== 'sniper') {
      ai.strafeT -= dt; if (ai.strafeT <= 0) { ai.strafeT = .4 + Math.random() * .8; ai.strafe = Math.random() < .5 ? -1 : 1; }
      mx = Math.cos(wantYaw) * ai.strafe; mz = -Math.sin(wantYaw) * ai.strafe; speed = 2.6 * D.strafe;
    }
    p.cr = dh > 25 && wkey !== 'sniper' && D.strafe < 1 && Math.random() < .02 ? !p.cr : p.cr;
    const err = Math.abs(angN(wantYaw - ai.aimY)) + Math.abs(wantPitch - ai.aimP);
    if (ai.react <= 0 && err < .08 && ai.fire <= 0 && ai.reload <= 0) {
      if (ai.mag > 0) {
        const mvPen = (Math.hypot(mx, mz) > 0 ? W.move * .5 : 0);
        const settle = 1 + 1.8 * Math.max(0, 1 - (ai.track || 0) / D.settle);   // первые выстрелы после обнаружения неточные
        const sp = ((W.pellets ? 0 : W.zoom ? W.scoped * 4 : W.spread) + mvPen + D.err * Math.min(1.6, .55 + dh / 40)) * settle;
        const ay = ai.aimY + gauss() * sp, ap = ai.aimP + gauss() * sp;
        for (let i = 0; i < (W.pellets || 1); i++) {
          const pe = W.pellets ? W.spread : 0;
          g.fire(p, [p.x, eyeH(p), p.z], dirOf(ay + gauss() * pe, ap + gauss() * pe), wkey, D.dmg);
        }
        ai.mag--;
        ai.fire = (W.auto ? W.rate * (dh > 22 ? 2.6 + Math.random() * 1.5 : 1.15) : W.rate * (1.4 + Math.random() * .8)) * D.tap;
        if (ai.mag <= 0 && ai.res > 0) ai.reload = W.reload;
        if (ai.mag <= 0 && ai.res <= 0 && p.cur === 'primary') { p.cur = 'pistol'; refill(p); }
      }
    }
  } else {
    if (p.cr && !(ai.hold && p.team === 1)) p.cr = false;
    let goal = null;
    if (ai.last && g.time - ai.lastT < 4) goal = ai.last;
    else if (ai.alert && g.time - ai.alert.t < 3) { wantYaw = yawTo(ai.alert.x - p.x, ai.alert.z - p.z); }
    if (goal) {
      if (!ai.chase || Math.hypot(ai.chase.x - goal.x, ai.chase.z - goal.z) > 2) { ai.chase = { ...goal }; ai.path = findPath(p.x, p.z, toCell(goal.x), toCell(goal.z)); ai.pi = 0; ai.hold = false; }
      if (Math.hypot(goal.x - p.x, goal.z - p.z) < 1.5) { ai.last = null; ai.chase = null; if (ai.goal) setGoal(p, ai.goal); }
    }
    if (ai.waitT <= 0 && ai.path && ai.pi < ai.path.length) {
      if (ai.pi + 1 < ai.path.length && ai.chk-- <= 0) { ai.chk = 3; while (ai.pi + 1 < ai.path.length && walkable(p.x, p.z, ai.path[ai.pi + 1].x, ai.path[ai.pi + 1].z) && ai.pi < ai.path.length - 2) ai.pi++; }
      const w = ai.path[ai.pi], dx = w.x - p.x, dz = w.z - p.z, d = Math.hypot(dx, dz);
      if (d < .45) ai.pi++;
      else { mx = dx / d; mz = dz / d; if (!(ai.alert && g.time - ai.alert.t < 3)) wantYaw = yawTo(dx, dz); }
      if (ai.pi >= ai.path.length) { ai.hold = true; ai.holdYaw = p.team === 0 ? Math.PI * (Math.random() < .5 ? .1 : -.1) : Math.PI + (Math.random() - .5) * 1.2; }
    } else if (ai.hold && !(ai.alert && g.time - ai.alert.t < 3)) {
      wantYaw = ai.holdYaw + Math.sin(g.time * .6 + p.x) * .6;
    }
    if (ai.hold && p.team === 1 && Math.hypot(mx, mz) < .01) p.cr = (p.x * 7 | 0) % 2 === 0;
  }
  // Поворот прицела с ограниченной скоростью
  const turn = D.turn * dt * (fighting ? 1 : .7);
  const dy = angN(wantYaw - ai.aimY); ai.aimY = angN(ai.aimY + Math.max(-turn, Math.min(turn, dy)));
  ai.aimP += Math.max(-turn, Math.min(turn, wantPitch - ai.aimP));
  p.yaw = ai.aimY; p.pitch = ai.aimP;
  // Расталкивание союзников
  for (const o of g.players.values()) if (o !== p && o.alive && o.team === p.team) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz);
    if (d < .9 && d > 1e-3) { mx += dx / d * .8; mz += dz / d * .8; }
  }
  const m = Math.hypot(mx, mz);
  if (m > 1e-3) {
    const sp = speed * (p.cr ? .5 : 1) * (wkey === 'sniper' ? .85 : 1);
    moveCircle(p, mx / Math.max(1, m) * sp * dt, mz / Math.max(1, m) * sp * dt, RADIUS);
    p.mv = sp * Math.min(1, m);
  } else p.mv = 0;
  // Застревание
  ai.stuck = (ai.stuck || 0) + dt;
  if (ai.stuck > 1.2) {
    if (!fighting && ai.path && ai.pi < ai.path.length && Math.hypot(p.x - ai.cx, p.z - ai.cz) < .3 && ai.goal) setGoal(p, ai.goal);
    ai.stuck = 0; ai.cx = p.x; ai.cz = p.z;
  }
}
export { solid, center };
const g_wkey = p => p.cur === 'primary' && p.prim ? p.prim : (p.sec || 'pistol');
export { botThrow };
