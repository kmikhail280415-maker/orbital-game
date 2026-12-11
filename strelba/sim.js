// Логика матча. Работает у хоста (в одиночной игре хост — сам игрок).
import { rayWorld, SPAWN, SITES, siteOf, center, CS, setMap, blockH, toCell } from './map.js';
import { WEAPONS, ARMOR_PRICE, NADE_TYPES, NADE_KEY, KNIVES, SKINS, MODEL_OF } from './weapons.js';
import { botRoundStart, updateBot, botHear } from './bot.js';

export const RADIUS = .35;
export const TEAM_NAMES = ['Террористы', 'Спецназ'];
export const ROUND_TIME = 115, FREEZE = 5, BUY_TIME = 25, END_TIME = 5, WIN_TO = 7, CAP_TIME = 14;
export const eyeH = p => p.cr ? 1.15 : 1.62;
export const dirOf = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
const BOT_NAMES = ['Гром', 'Филин', 'Барс', 'Сыч', 'Ёрш', 'Клык', 'Тень', 'Шквал', 'Рысь', 'Кедр', 'Сокол', 'Вьюга'];

function raySphere(o, d, cx, cy, cz, r) {
  const ox = o[0] - cx, oy = o[1] - cy, oz = o[2] - cz;
  const b = ox * d[0] + oy * d[1] + oz * d[2], c = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc); let t = -b - s; if (t < 0) t = -b + s;
  return t > 0 ? t : null;
}
function rayCyl(o, d, cx, cz, r, top) {
  const ox = o[0] - cx, oz = o[2] - cz, a = d[0] * d[0] + d[2] * d[2];
  if (a < 1e-8) return null;
  const b = 2 * (ox * d[0] + oz * d[2]), c = ox * ox + oz * oz - r * r, disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  for (const t of [(-b - s) / (2 * a), (-b + s) / (2 * a)]) {
    if (t <= 0) continue;
    const y = o[1] + d[1] * t;
    if (y >= 0 && y <= top) return t;
  }
  return null;
}
// Попадание луча: ближайшее из стены и противников
export function hitscan(players, shooter, o, d, maxT = 140) {
  let best = rayWorld(o[0], o[1], o[2], d[0], d[1], d[2], maxT), hit = null, head = false, legs = false;
  for (const p of players.values()) {
    if (!p.alive || p.id === shooter.id || p.team === shooter.team) continue;
    const top = p.cr ? .98 : 1.42, hy = p.cr ? 1.16 : 1.62;
    let t = raySphere(o, d, p.x, hy, p.z, .22);
    if (t !== null && t < best) { best = t; hit = p; head = true; legs = false; }
    t = rayCyl(o, d, p.x, p.z, RADIUS, top);
    if (t !== null && t < best) { best = t; hit = p; head = false; legs = o[1] + d[1] * t < (p.cr ? .5 : .8); }
  }
  return { t: best, hit, head, legs };
}

// ---- Гранаты: одинаковая физика у хоста и у всех для картинки ----
export const NADE_FUSE = { he: 1.7, flash: 1.5, smoke: 1.8 };
export const SMOKE_TIME = 16, SMOKE_R = 3.1;
const nBlocked = (x, y, z) => y - .06 < blockH(toCell(x), toCell(z));
export function stepNade(n, dt) {
  const sub = 4, h = dt / sub;
  for (let i = 0; i < sub; i++) {
    n.vy -= 15 * h;
    let nx = n.x + n.vx * h; if (nBlocked(nx, n.y, n.z)) { n.vx *= -.45; n.vz *= .8; n.vy *= .8; nx = n.x; n.b = 1; } n.x = nx;
    let nz = n.z + n.vz * h; if (nBlocked(n.x, n.y, nz)) { n.vz *= -.45; n.vx *= .8; n.vy *= .8; nz = n.z; n.b = 1; } n.z = nz;
    let ny = n.y + n.vy * h;
    if (ny < .06) { ny = .06; if (n.vy < -1.2) n.b = 1; n.vy = Math.abs(n.vy) < 1 ? 0 : -n.vy * .35; n.vx *= .7; n.vz *= .7; }
    else if (nBlocked(n.x, ny, n.z)) { if (n.vy < -1.2) n.b = 1; n.vy = n.vy < 0 ? (Math.abs(n.vy) < 1 ? 0 : -n.vy * .3) : -n.vy * .3; n.vx *= .7; n.vz *= .7; ny = n.y; }
    n.y = ny;
  }
}
// Перекрывает ли дым отрезок a→b
export function smokeBlocks(smokes, ax, ay, az, bx, by, bz) {
  for (const s of smokes) {
    if (s.age < .7 || s.t < .5) continue;
    const dx = bx - ax, dy = by - ay, dz = bz - az, L2 = dx * dx + dy * dy + dz * dz || 1;
    let k = ((s.x - ax) * dx + (1.3 - ay) * dy + (s.z - az) * dz) / L2; k = Math.max(0, Math.min(1, k));
    const px = ax + dx * k - s.x, py = ay + dy * k - 1.3, pz = az + dz * k - s.z;
    if (px * px + py * py * 1.6 + pz * pz < SMOKE_R * SMOKE_R) return true;
  }
  return false;
}
const sanitizeEq = eq => { const o = {}; if (eq && typeof eq === 'object') for (const k in eq) if ((MODEL_OF[k] || k === 'knife') && SKINS[eq[k]]) o[k] = eq[k]; return o; };

// Смотреть при появлении в сторону вражеского спавна
function spawnYaw(team) {
  const avg = cs => cs.reduce((a, [x, z]) => [a[0] + x / cs.length, a[1] + z / cs.length], [0, 0]);
  const [ax, az] = avg(SPAWN[team]), [bx, bz] = avg(SPAWN[1 - team]);
  return Math.atan2(-(bx - ax), -(bz - az));
}
export class Game {
  constructor({ diff = 'normal', fill = true, map = 'desert' } = {}) {
    this.map = setMap(map);
    this.players = new Map(); this.events = []; this.ph = 'lobby'; this.tm = 0; this.rd = 0;
    this.sc = [0, 0]; this.cap = { a: 0, b: 0 }; this.loss = [0, 0]; this.diff = diff; this.fill = fill;
    this.nades = []; this.smokes = []; this.nadeSeq = 0;
    this.time = 0; this.callout = [null, null]; this.plan = 'a'; this.winner = -1; this.botSeq = 0; this.capWarn = { a: 0, b: 0 };
  }
  addPlayer(id, name, team, bot = false) {
    const p = { id, name, team, bot, x: 0, z: 0, yaw: 0, pitch: 0, cr: false, hp: 100, ar: 0, alive: false, money: 800, k: 0, d: 0, prim: null, sec: 'pistol', cur: 'pistol', sp: 0, mv: 0, nh: 0, nf: 0, ns: 0, nt: 'he', kn: 'tactical', eq: {} };
    if (bot) {   // ботам — случайные ножи и иногда скины, чтобы было видно разнообразие
      const ks = Object.keys(KNIVES), ss = Object.keys(SKINS).filter(k => k !== 'none');
      p.kn = ks[Math.random() * ks.length | 0];
      for (const w of Object.keys(MODEL_OF)) if (Math.random() < .3) p.eq[w] = ss[Math.random() * ss.length | 0];
    }
    this.players.set(id, p); return p;
  }
  setCosmetics(p, cos) {
    if (!p || !cos) return;
    if (KNIVES[cos.kn]) p.kn = cos.kn;
    p.eq = sanitizeEq(cos.eq);
  }
  removePlayer(id) { this.players.delete(id); }
  humans(team) { return [...this.players.values()].filter(p => !p.bot && (team === undefined || p.team === team)); }
  fillBots() {
    for (const team of [0, 1]) {
      const want = this.fill ? Math.max(0, 5 - this.humans(team).length) : 0;
      const bots = [...this.players.values()].filter(p => p.bot && p.team === team);
      while (bots.length > want) this.players.delete(bots.pop().id);
      for (let i = bots.length; i < want; i++) {
        const id = 'bot' + (++this.botSeq);
        const used = new Set([...this.players.values()].map(p => p.name));
        const name = BOT_NAMES.find(n => !used.has(n)) || 'Бот ' + this.botSeq;
        const b = this.addPlayer(id, name, team, true);
        if (this.rd > 1) b.money = 2400;
      }
    }
  }
  startMatch() {
    this.sc = [0, 0]; this.rd = 0; this.loss = [0, 0]; this.winner = -1;
    for (const p of this.players.values()) Object.assign(p, { money: 800, k: 0, d: 0, prim: null, sec: 'pistol', ar: 0, alive: false, nh: 0, nf: 0, ns: 0 });
    this.newRound();
  }
  newRound() {
    this.rd++; this.fillBots();
    this.cap = { a: 0, b: 0 }; this.capWarn = { a: 0, b: 0 }; this.callout = [null, null]; this.nades = []; this.smokes = []; this.plan = Math.random() < .5 ? 'a' : 'b';
    const used = [new Set(), new Set()];
    for (const p of this.players.values()) {
      const cells = SPAWN[p.team]; let c;
      for (let i = 0; i < 50; i++) { c = cells[Math.random() * cells.length | 0]; if (!used[p.team].has(c)) break; }
      used[p.team].add(c);
      if (!p.alive) { p.prim = null; p.sec = 'pistol'; p.ar = 0; p.nh = p.nf = p.ns = 0; }
      Object.assign(p, { x: center(c[0]), z: center(c[1]), yaw: spawnYaw(p.team), pitch: 0, hp: 100, alive: true, cr: false });
      p.cur = p.prim ? 'primary' : 'pistol'; p.sp++;
    }
    this.ph = 'freeze'; this.tm = FREEZE;
    const bots = [...this.players.values()].filter(p => p.bot);
    for (const t of [0, 1]) bots.filter(b => b.team === t).forEach((b, i) => botRoundStart(this, b, i));
    this.events.push(['rs', this.rd]);
  }
  canBuy(p) { return p && p.alive && (this.ph === 'freeze' || (this.ph === 'live' && ROUND_TIME - this.tm < BUY_TIME)); }
  buy(p, item) {
    if (!this.canBuy(p)) return false;
    if (item === 'armor') { if (p.ar >= 100 || p.money < ARMOR_PRICE) return false; p.money -= ARMOR_PRICE; p.ar = 100; return true; }
    const w = WEAPONS[item]; if (!w || !w.price || p.money < w.price) return false;
    if (w.nade) { const f = NADE_KEY[item]; if (p[f] >= w.max) return false; p[f]++; p.money -= w.price; return true; }
    if (w.slot !== 'pistol' && w.slot !== 'primary') return false;
    if (w.slot === 'pistol') { if (p.sec === item) return false; p.sec = item; p.cur = 'pistol'; }
    else { if (p.prim === item) return false; p.prim = item; p.cur = 'primary'; }
    p.money -= w.price; p.sp2 = (p.sp2 || 0) + 1; return true;
  }
  update(dt) {
    this.time += dt;
    if (this.ph === 'lobby' || this.ph === 'over') return;
    this.tm -= dt;
    if (this.ph === 'freeze') { if (this.tm <= 0) { this.ph = 'live'; this.tm = ROUND_TIME; this.events.push(['go']); } }
    else if (this.ph === 'end') { if (this.tm <= 0) { if (Math.max(...this.sc) >= WIN_TO) { this.ph = 'over'; this.winner = this.sc[0] > this.sc[1] ? 0 : 1; this.events.push(['over', this.winner]); } else this.newRound(); } }
    if (this.ph === 'live' || this.ph === 'end') for (const p of this.players.values()) if (p.bot && p.alive) updateBot(this, p, dt);
    for (let i = this.nades.length - 1; i >= 0; i--) { const n = this.nades[i]; stepNade(n, dt); n.t -= dt; if (n.t <= 0) { this.nades.splice(i, 1); this.detonate(n); } }
    for (let i = this.smokes.length - 1; i >= 0; i--) { const s = this.smokes[i]; s.t -= dt; s.age += dt; if (s.t <= 0) this.smokes.splice(i, 1); }
    if (this.ph !== 'live') return;
    for (const s of ['a', 'b']) {
      let atk = 0, def = 0;
      for (const p of this.players.values()) if (p.alive && siteOf(p.x, p.z) === s) p.team === 0 ? atk++ : def++;
      if (atk > 0 && def === 0) {
        if (this.capWarn[s] < this.time - 6) { this.events.push(['msg', 'Террористы захватывают точку ' + s.toUpperCase() + '!']); this.capWarn[s] = this.time; }
        this.cap[s] += dt / CAP_TIME;
      } else if (atk === 0) this.cap[s] = Math.max(0, this.cap[s] - dt / 20);
      if (this.cap[s] >= 1) return this.endRound(0, 'Точка ' + s.toUpperCase() + ' захвачена');
    }
    const alive = [0, 1].map(t => [...this.players.values()].some(p => p.team === t && p.alive));
    if (!alive[0]) return this.endRound(1, 'Все террористы уничтожены');
    if (!alive[1]) return this.endRound(0, 'Весь спецназ уничтожен');
    if (this.tm <= 0) return this.endRound(1, 'Время вышло — точки удержаны');
  }
  endRound(win, why) {
    this.sc[win]++; this.ph = 'end'; this.tm = END_TIME;
    const lose = 1 - win; this.loss[win] = 0; this.loss[lose] = Math.min(4, this.loss[lose] + 1);
    for (const p of this.players.values()) p.money = Math.min(16000, p.money + (p.team === win ? 3200 : 1400 + this.loss[lose] * 500));
    this.events.push(['end', win, why]);
  }
  // Выстрел, посчитанный здесь (боты и игрок-хост)
  fire(p, o, d, wkey, mul = 1) {
    const r = hitscan(this.players, p, o, d);
    this.shotResult(p, o, d, r.t, r.hit, r.head, wkey, r.hit && !r.hit.bot ? mul : 1, r.legs);
  }
  wkeyOf(p) { return p.cur === 'knife' ? 'knife' : p.cur === 'nade' ? (p.nt || 'he') : p.cur === 'primary' && p.prim ? p.prim : (p.sec || 'pistol'); }
  // Бросок гранаты: o — откуда, v — скорость
  throwNade(p, type, o, v) {
    if (!p || !p.alive || this.ph !== 'live' || !WEAPONS[type] || !WEAPONS[type].nade) return false;
    const f = NADE_KEY[type]; if (!(p[f] > 0)) return false;
    if (![...o, ...v].every(Number.isFinite) || Math.hypot(o[0] - p.x, o[2] - p.z) > 1.5) return false;
    const sp = Math.hypot(...v); if (sp > 26) v = v.map(c => c * 26 / sp);
    p[f]--;
    const n = { id: ++this.nadeSeq, type, x: o[0], y: Math.max(.2, Math.min(2.2, o[1])), z: o[2], vx: v[0], vy: v[1], vz: v[2], t: NADE_FUSE[type], owner: p.id, team: p.team };
    this.nades.push(n);
    this.events.push(['nt', n.id, type, +n.x.toFixed(2), +n.y.toFixed(2), +n.z.toFixed(2), +n.vx.toFixed(2), +n.vy.toFixed(2), +n.vz.toFixed(2), p.id]);
    botHear(this, p);
    return true;
  }
  detonate(n) {
    this.events.push(['nb', n.id, n.type, +n.x.toFixed(2), +n.y.toFixed(2), +n.z.toFixed(2)]);
    const owner = this.players.get(n.owner) || { id: n.owner, x: n.x, z: n.z, k: 0, money: 0, team: n.team };
    if (n.type === 'he') {
      for (const v of this.players.values()) {
        if (!v.alive || (v.team === n.team && v.id !== n.owner)) continue;
        const dx = v.x - n.x, dy = 1 - n.y, dz = v.z - n.z, d = Math.hypot(dx, dy, dz);
        if (d > 7.5) continue;
        if (rayWorld(n.x, n.y + .25, n.z, dx / d, (dy - .25) / d, dz / d, d) < d - .3) continue;
        const dmg = 98 * Math.pow(1 - d / 7.5, 1.4) * (v.id === n.owner ? .5 : 1);
        if (dmg > 1) this.damage(v, owner, dmg, false, 'he');
      }
    } else if (n.type === 'flash') {
      for (const v of this.players.values()) {   // ботов слепит здесь, живых игроков — у них на экране
        if (!v.bot || !v.alive || !v.ai) continue;
        const ey = eyeH(v), dx = n.x - v.x, dy = n.y - ey, dz = n.z - v.z, d = Math.hypot(dx, dy, dz);
        if (d > 28 || rayWorld(v.x, ey, v.z, dx / d, dy / d, dz / d, d) < d - .3) continue;
        const fwd = dirOf(v.yaw, v.pitch), dot = (fwd[0] * dx + fwd[1] * dy + fwd[2] * dz) / d;
        const k = (dot > .5 ? 1 : dot > 0 ? .6 : .2) * (1 - d / 28);
        if (k > .05) { v.ai.blind = this.time + 4 * k; v.ai.vis = false; v.ai.tgt = null; }
      }
    } else if (n.type === 'smoke') this.smokes.push({ x: n.x, z: n.z, t: SMOKE_TIME, age: 0 });
  }
  // Выстрел игрока, у которого попадание посчитал его собственный компьютер
  remoteShot(p, m) {
    if (!p || !p.alive || this.ph !== 'live') return;
    if (m.w === 'knife') {   // удар ножом: проверяем дистанцию
      const v = m.hit ? this.players.get(m.hit) : null;
      if (v && v.alive && v.team !== p.team && Math.hypot(v.x - p.x, v.z - p.z) < 3.2) this.damage(v, p, WEAPONS.knife.dmg * (m.heavy ? WEAPONS.knife.heavy : 1) * (m.head ? WEAPONS.knife.head : 1), !!m.head, 'knife');
      this.events.push(['sl', p.id]);
      return;
    }
    const wkey = m.w === 'pistol' ? (p.sec || 'pistol') : p.prim; if (!wkey) return;
    const v = m.hit ? this.players.get(m.hit) : null;
    this.shotResult(p, m.o, m.d, m.t, v && v.alive && v.team !== p.team ? v : null, !!m.head, wkey, 1, !m.head && !!m.legs);
  }
  shotResult(p, o, d, t, hit, head, wkey, mul = 1, legs = false) {
    const e = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    if (!(m_quiet(this, p, wkey))) this.events.push(['tr', p.id, +o[0].toFixed(2), +o[1].toFixed(2), +o[2].toFixed(2), +e[0].toFixed(2), +e[1].toFixed(2), +e[2].toFixed(2), wkey, hit ? 1 : 0]);
    botHear(this, p);
    if (hit) { const w = WEAPONS[wkey]; const fall = w.fall ? Math.max(w.fallMin, 1 - t / w.fall) : 1; const dmg = w.oneShot && !legs ? 1e4 : w.dmg * (head ? w.head : legs ? .75 : 1) * mul * fall; this.damage(hit, p, dmg, head, wkey); }  // снайперка: голова или тело — всегда насмерть  // голова сильнее, ноги слабее
  }
  damage(v, a, dmg, head, wkey) {
    if (!v.alive) return;
    if (v.ar > 0) { const absorb = dmg * .42 * (1 - (WEAPONS[wkey].pen || 0)); v.ar = Math.max(0, v.ar - dmg * .3); dmg -= absorb; }
    v.hp -= dmg;
    this.events.push(['hit', v.id, +a.x.toFixed(1), +a.z.toFixed(1), a.id, head ? 1 : 0]);
    if (v.bot && v.ai) { v.ai.alert = { x: a.x, z: a.z, t: this.time }; }
    if (v.hp <= 0) {
      v.hp = 0; v.alive = false; v.d++; a.k++; a.money = Math.min(16000, a.money + WEAPONS[wkey].kill);
      this.events.push(['k', a.id, v.id, wkey, head ? 1 : 0]);
    }
  }
  snapshot() {
    const r2 = v => Math.round(v * 100) / 100;
    return {
      t: 's', ph: this.ph, tm: Math.max(0, Math.round(this.tm * 10) / 10), rd: this.rd, sc: this.sc, cap: [r2(this.cap.a), r2(this.cap.b)], win: this.winner, diff: this.diff, fill: this.fill, map: this.map,
      pl: [...this.players.values()].map(p => [p.id, p.name, p.team, p.bot ? 1 : 0, r2(p.x), r2(p.z), r2(p.yaw), r2(p.pitch), p.cr ? 1 : 0, Math.ceil(p.hp), Math.ceil(p.ar), p.alive ? 1 : 0, p.money, p.k, p.d, p.prim, p.cur, p.sp, p.sp2 || 0, r2(p.mv || 0), p.sec || 'pistol', p.nh, p.nf, p.ns, p.nt || 'he', p.kn, (p.eq && p.eq[this.wkeyOf(p) === 'knife' ? 'knife' : this.wkeyOf(p)]) || 'none'])
    };
  }
}
export const SNAP_KEYS = ['id', 'name', 'team', 'bot', 'x', 'z', 'yaw', 'pitch', 'cr', 'hp', 'ar', 'alive', 'money', 'k', 'd', 'prim', 'cur', 'sp', 'sp2', 'mv', 'sec', 'nh', 'nf', 'ns', 'nt', 'kn', 'sk'];
// дробь: один трассер на выстрел, а не на каждую дробинку
function m_quiet(g, p, wkey) { const w = WEAPONS[wkey]; if (!w || !w.pellets) return false; const k = p.id + ':' + g.time.toFixed(3); if (g._pq === k) return true; g._pq = k; return false; }
export { SITES, CS };
