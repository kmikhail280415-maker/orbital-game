// Логика матча. Работает у хоста (в одиночной игре хост — сам игрок).
import { rayWorld, SPAWN, SITES, siteOf, center, CS, setMap } from './map.js';
import { WEAPONS, ARMOR_PRICE } from './weapons.js';
import { botRoundStart, updateBot, botHear } from './bot.js';

export const RADIUS = .35;
export const TEAM_NAMES = ['Атака', 'Защита'];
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
    this.time = 0; this.callout = [null, null]; this.plan = 'a'; this.winner = -1; this.botSeq = 0; this.capWarn = { a: 0, b: 0 };
  }
  addPlayer(id, name, team, bot = false) {
    const p = { id, name, team, bot, x: 0, z: 0, yaw: 0, pitch: 0, cr: false, hp: 100, ar: 0, alive: false, money: 800, k: 0, d: 0, prim: null, sec: 'pistol', cur: 'pistol', sp: 0, mv: 0 };
    this.players.set(id, p); return p;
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
    for (const p of this.players.values()) Object.assign(p, { money: 800, k: 0, d: 0, prim: null, sec: 'pistol', ar: 0, alive: false });
    this.newRound();
  }
  newRound() {
    this.rd++; this.fillBots();
    this.cap = { a: 0, b: 0 }; this.capWarn = { a: 0, b: 0 }; this.callout = [null, null]; this.plan = Math.random() < .5 ? 'a' : 'b';
    const used = [new Set(), new Set()];
    for (const p of this.players.values()) {
      const cells = SPAWN[p.team]; let c;
      for (let i = 0; i < 50; i++) { c = cells[Math.random() * cells.length | 0]; if (!used[p.team].has(c)) break; }
      used[p.team].add(c);
      if (!p.alive) { p.prim = null; p.sec = 'pistol'; p.ar = 0; }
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
    if (this.ph !== 'live') return;
    for (const s of ['a', 'b']) {
      let atk = 0, def = 0;
      for (const p of this.players.values()) if (p.alive && siteOf(p.x, p.z) === s) p.team === 0 ? atk++ : def++;
      if (atk > 0 && def === 0) {
        if (this.capWarn[s] < this.time - 6) { this.events.push(['msg', 'Атака захватывает точку ' + s.toUpperCase() + '!']); this.capWarn[s] = this.time; }
        this.cap[s] += dt / CAP_TIME;
      } else if (atk === 0) this.cap[s] = Math.max(0, this.cap[s] - dt / 20);
      if (this.cap[s] >= 1) return this.endRound(0, 'Точка ' + s.toUpperCase() + ' захвачена');
    }
    const alive = [0, 1].map(t => [...this.players.values()].some(p => p.team === t && p.alive));
    if (!alive[0]) return this.endRound(1, 'Атака уничтожена');
    if (!alive[1]) return this.endRound(0, 'Защита уничтожена');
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
  wkeyOf(p) { return p.cur === 'primary' && p.prim ? p.prim : (p.sec || 'pistol'); }
  // Выстрел игрока, у которого попадание посчитал его собственный компьютер
  remoteShot(p, m) {
    if (!p || !p.alive || this.ph !== 'live') return;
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
      pl: [...this.players.values()].map(p => [p.id, p.name, p.team, p.bot ? 1 : 0, r2(p.x), r2(p.z), r2(p.yaw), r2(p.pitch), p.cr ? 1 : 0, Math.ceil(p.hp), Math.ceil(p.ar), p.alive ? 1 : 0, p.money, p.k, p.d, p.prim, p.cur, p.sp, p.sp2 || 0, r2(p.mv || 0), p.sec || 'pistol'])
    };
  }
}
export const SNAP_KEYS = ['id', 'name', 'team', 'bot', 'x', 'z', 'yaw', 'pitch', 'cr', 'hp', 'ar', 'alive', 'money', 'k', 'd', 'prim', 'cur', 'sp', 'sp2', 'mv', 'sec'];
// дробь: один трассер на выстрел, а не на каждую дробинку
function m_quiet(g, p, wkey) { const w = WEAPONS[wkey]; if (!w || !w.pellets) return false; const k = p.id + ':' + g.time.toFixed(3); if (g._pq === k) return true; g._pq = k; return false; }
export { SITES, CS };
