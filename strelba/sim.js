// Логика матча. Работает у хоста (в одиночной игре хост — сам игрок).
import { rayWorld, SPAWN, SITES, siteOf, center, CS, setMap, blockH, toCell, moveCircle } from './map.js';
import { WEAPONS, ARMOR_PRICE, GEAR, NADE_TYPES, NADE_KEY, KNIVES, SKINS, MODEL_OF } from './weapons.js';
import { botRoundStart, updateBot, botHear, botFakeHear } from './bot.js';

export const RADIUS = .35;
export const TEAM_NAMES = ['Террористы', 'Спецназ'];
export const ROUND_TIME = 115, FREEZE = 5, BUY_TIME = 25, END_TIME = 5, WIN_TO = 7, CAP_TIME = 14;
export const eyeH = p => p.cr ? 1.15 : 1.62;
// Хитбокс: голова — шар, тело — цилиндр (совпадают с моделью бойца)
export const HEAD_Y = cr => cr ? 1.29 : 1.66, HEAD_R = .24, BODY_TOP = cr => cr ? 1.05 : 1.43;
// Режимы игры
export const MODES = {
  bomb:     { name: 'Закладка бомбы', short: 'Бомба', rounds: true, winTo: 7, size: 5, desc: 'Террористы закладывают бомбу на точку A или B, спецназ не даёт или обезвреживает' },
  capture:  { name: 'Захват точек', short: 'Захват', rounds: true, winTo: 7, size: 5, desc: 'Террористы захватывают точку, стоя на ней, спецназ удерживает' },
  tdm:      { name: 'Командный бой насмерть', short: 'Бой насмерть', rounds: false, time: 300, killsTo: 60, respawn: 2.5, size: 5, free: true, desc: 'Возрождение сразу, всё оружие бесплатно. Побеждает команда, первой набравшая 60 убийств' },
  duel:     { name: 'Дуэль 1 на 1', short: 'Дуэль', rounds: true, winTo: 5, size: 1, roundTime: 60, money: 5000, desc: 'Один на один, раунды до 5 побед, у каждого $5000 в начале раунда' },
  gungame:  { name: 'Гонка вооружений', short: 'Гонка', rounds: false, time: 600, respawn: 2, size: 5, desc: 'За каждое убийство — новое оружие. Кто первым убьёт с ножом — победил' },
  training: { name: 'Тренировка', short: 'Тренировка', rounds: false, time: 60, size: 0, free: true, desc: 'Стрельбище с мишенями: 60 секунд, считаются попадания и выстрелы в голову' },
};
export const GG_LADDER = ['rifle', 'vihr', 'scar', 'g36', 'p90', 'aks74u', 'smg', 'uzi', 'saiga', 'shotgun', 'dmr', 'sniper', 'lmg', 'kobra', 'fiveseven', 'pistol', 'knife'];
export const PLANT_TIME = 3.2, BOMB_TIME = 40, DEFUSE_TIME = 10, DEFUSE_KIT = 5;
export const FIRE_TIME = 7, FIRE_R = 2.3;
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
    if (p.dummy && p.dummy.down) continue;
    const top = BODY_TOP(p.cr), hy = HEAD_Y(p.cr);
    let t = raySphere(o, d, p.x, hy, p.z, HEAD_R);
    if (t !== null && t < best) { best = t; hit = p; head = true; legs = false; }
    t = rayCyl(o, d, p.x, p.z, RADIUS, top);
    if (t !== null && t < best) { best = t; hit = p; head = false; legs = o[1] + d[1] * t < (p.cr ? .5 : .8); }
  }
  return { t: best, hit, head, legs };
}

// ---- Гранаты: одинаковая физика у хоста и у всех для картинки ----
export const NADE_FUSE = { he: 1.7, flash: 1.5, smoke: 1.8, molly: 2.2, decoy: 1.6 };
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
const sanitizeSt = st => { const o = {}; if (st && typeof st === 'object') for (const k in st) if (MODEL_OF[k] && typeof st[k] === 'string' && /^[a-z0-9]{1,12}$/.test(st[k])) o[k] = st[k]; return o; };
const sanitizeEq = eq => { const o = {}; if (eq && typeof eq === 'object') for (const k in eq) if ((MODEL_OF[k] || k === 'knife') && SKINS[eq[k]]) o[k] = eq[k]; return o; };

// Смотреть при появлении в сторону вражеского спавна
function spawnYaw(team) {
  const avg = cs => cs.reduce((a, [x, z]) => [a[0] + x / cs.length, a[1] + z / cs.length], [0, 0]);
  const [ax, az] = avg(SPAWN[team]), [bx, bz] = avg(SPAWN[1 - team]);
  return Math.atan2(-(bx - ax), -(bz - az));
}
export class Game {
  constructor({ diff = 'normal', fill = true, map = 'desert', mode = 'bomb' } = {}) {
    this.mode = MODES[mode] ? mode : 'bomb'; this.M = MODES[this.mode];
    this.map = setMap(this.mode === 'training' ? 'range' : map);
    this.players = new Map(); this.events = []; this.ph = 'lobby'; this.tm = 0; this.rd = 0;
    this.sc = [0, 0]; this.cap = { a: 0, b: 0 }; this.loss = [0, 0]; this.diff = diff; this.fill = fill;
    this.nades = []; this.smokes = []; this.fires = []; this.decoys = []; this.nadeSeq = 0;
    this.bomb = null; this.stat = { shots: 0, hits: 0, heads: 0 };
    this.time = 0; this.callout = [null, null]; this.plan = 'a'; this.winner = -1; this.botSeq = 0; this.capWarn = { a: 0, b: 0 };
  }
  addPlayer(id, name, team, bot = false) {
    const p = { id, name, team, bot, x: 0, z: 0, yaw: 0, pitch: 0, cr: false, hp: 100, ar: 0, hm: 0, kit: 0, alive: false, money: 800, k: 0, d: 0, prim: null, sec: 'pistol', cur: 'pistol', sp: 0, mv: 0, nh: 0, nf: 0, ns: 0, nm: 0, nd: 0, nt: 'he', kn: 'tactical', eq: {}, lk: -1, rk: 0, bomb: 0, act: 0, actP: 0, use: false, gg: 0, ko: 0, prot: 0, resp: 0 };
    if (bot) {   // ботам — случайные ножи и иногда скины, чтобы было видно разнообразие
      const ks = Object.keys(KNIVES), ss = Object.keys(SKINS).filter(k => k !== 'none');
      p.kn = ks[Math.random() * ks.length | 0]; p.rk = 1 + (Math.random() * 12 | 0); p.lk = Math.random() < .5 ? 0 : 1 + (Math.random() * 48 | 0);
      for (const w of Object.keys(MODEL_OF)) if (Math.random() < .3) p.eq[w] = ss[Math.random() * ss.length | 0];
    }
    this.players.set(id, p); return p;
  }
  setCosmetics(p, cos) {
    if (!p || !cos) return;
    if (KNIVES[cos.kn]) p.kn = cos.kn;
    p.eq = sanitizeEq(cos.eq);
    p.lk = Number.isInteger(cos.lk) && cos.lk >= 0 && cos.lk < 49 ? cos.lk : -1;
    p.rk = Number.isInteger(cos.rk) && cos.rk >= 0 && cos.rk < 40 ? cos.rk : 0;
    p.st = sanitizeSt(cos.st);
    p.fc = typeof cos.fc === 'string' && /^[A-Z2-9]{5}$/.test(cos.fc) ? cos.fc : '';
  }
  removePlayer(id) { const p = this.players.get(id); if (p && p.bomb) this.dropBomb(p); this.players.delete(id); }
  humans(team) { return [...this.players.values()].filter(p => !p.bot && (team === undefined || p.team === team)); }
  fillBots() {
    for (const team of [0, 1]) {
      const size = this.M.size;
      const want = this.mode === 'training' ? 0 : this.fill || this.mode === 'duel' ? Math.max(0, size - this.humans(team).length) : 0;
      const bots = [...this.players.values()].filter(p => p.bot && p.team === team && !p.dummy);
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
    this.sc = [0, 0]; this.rd = 0; this.loss = [0, 0]; this.winner = -1; this.stat = { shots: 0, hits: 0, heads: 0 };
    for (const p of this.players.values()) Object.assign(p, { money: 800, k: 0, d: 0, prim: null, sec: 'pistol', ar: 0, hm: 0, kit: 0, alive: false, nh: 0, nf: 0, ns: 0, nm: 0, nd: 0, gg: 0, ko: 0, hs: 0 });
    if (this.mode === 'training') {
      for (const id of [...this.players.keys()]) if (this.players.get(id).dummy) this.players.delete(id);
      for (let i = 0; i < 6; i++) { const d = this.addPlayer('dm' + i, 'Мишень', 1, true); d.dummy = { down: 0 }; }
      for (const p of this.players.values()) if (!p.bot) p.team = 0;
    }
    if (this.mode === 'gungame') for (const p of this.players.values()) this.ggArm(p);
    this.newRound();
  }
  spawnCell(team, used) {
    const cells = SPAWN[team]; let c;
    for (let i = 0; i < 50; i++) { c = cells[Math.random() * cells.length | 0]; if (!used || !used.has(c)) break; }
    if (used) used.add(c);
    return c;
  }
  newRound() {
    this.rd++; this.fillBots();
    this.cap = { a: 0, b: 0 }; this.capWarn = { a: 0, b: 0 }; this.callout = [null, null]; this.nades = []; this.smokes = []; this.fires = []; this.decoys = [];
    this.plan = Math.random() < .5 ? 'a' : 'b'; this.bomb = null;
    const used = [new Set(), new Set()];
    for (const p of this.players.values()) {
      if (p.dummy) { this.placeDummy(p); continue; }
      const c = this.spawnCell(p.team, used[p.team]);
      if (!p.alive && this.mode !== 'gungame') { p.prim = null; p.sec = 'pistol'; p.ar = 0; p.hm = 0; p.kit = 0; p.nh = p.nf = p.ns = p.nm = p.nd = 0; }
      if (this.M.money) p.money = this.M.money;
      if (this.M.free) p.money = 16000;
      Object.assign(p, { x: center(c[0]), z: center(c[1]), yaw: spawnYaw(p.team), pitch: 0, hp: 100, alive: true, cr: false, bomb: 0, act: 0, actP: 0, prot: 0 });
      p.cur = p.ko ? 'knife' : p.prim ? 'primary' : 'pistol'; p.sp++;
    }
    if (this.mode === 'bomb') {   // бомба у случайного террориста
      const ts = [...this.players.values()].filter(p => p.team === 0 && p.alive);
      const h = ts.filter(p => !p.bot), pickT = (h.length && Math.random() < .5 ? h : ts);
      if (pickT.length) { const c = pickT[Math.random() * pickT.length | 0]; c.bomb = 1; this.bomb = { st: 'carried', x: c.x, z: c.z, t: 0, by: c.id, site: null }; }
    }
    this.ph = this.M.rounds ? 'freeze' : 'live'; this.tm = this.M.rounds ? (this.mode === 'duel' ? 3 : FREEZE) : this.M.time;
    const bots = [...this.players.values()].filter(p => p.bot && !p.dummy);
    for (const t of [0, 1]) bots.filter(b => b.team === t).forEach((b, i) => botRoundStart(this, b, i));
    this.events.push(['rs', this.rd, this.mode]);
    if (!this.M.rounds) this.events.push(['go']);
  }
  // Мишени на стрельбище: встают в случайном месте перед игроком
  placeDummy(p) {
    const cells = SPAWN[1]; const c = cells[Math.random() * cells.length | 0];
    Object.assign(p, { x: center(c[0]) + (Math.random() - .5), z: center(c[1]) + (Math.random() - .5), yaw: spawnYaw(1), hp: 100, alive: true, cr: Math.random() < .2, prim: null, sec: 'pistol', cur: 'pistol' });
    p.dummy = { down: 0, ox: p.x, ph: Math.random() * 6, amp: Math.random() < .5 ? 0 : 1 + Math.random() * 2.5 };
    p.sp++;
  }
  canBuy(p) {
    if (!p || !p.alive) return false;
    if (this.mode === 'gungame') return false;
    if (this.M.free) return true;
    return this.ph === 'freeze' || (this.ph === 'live' && (this.M.roundTime || ROUND_TIME) - this.tm < BUY_TIME && !(this.bomb && this.bomb.st === 'planted'));
  }
  price(k) { return this.M.free ? 0 : GEAR[k] ? GEAR[k].price : WEAPONS[k] ? WEAPONS[k].price : 1e9; }
  buy(p, item) {
    if (!this.canBuy(p)) return false;
    const pr = this.price(item);
    if (GEAR[item]) {
      if (p.money < pr) return false;
      if (item === 'kit') { if (p.team !== 1 || p.kit || this.mode !== 'bomb') return false; p.kit = 1; }
      else if (item === 'armor') { if (p.ar >= 100) return false; p.ar = 100; }
      else if (item === 'helmet') { if (p.ar >= 100 && p.hm) return false; const cost = p.ar >= 100 && !this.M.free ? 350 : pr; if (p.money < cost) return false; p.ar = 100; p.hm = 1; p.money -= cost; return true; }
      p.money -= pr; return true;
    }
    const w = WEAPONS[item]; if (!w || (!w.price && !this.M.free) || p.money < pr) return false;
    if (w.nade) { const f = NADE_KEY[item]; if (p[f] >= w.max) return false; p[f]++; p.money -= pr; return true; }
    if (w.slot !== 'pistol' && w.slot !== 'primary') return false;
    if (w.slot === 'pistol') { if (p.sec === item) return false; p.sec = item; p.cur = 'pistol'; }
    else { if (p.prim === item) return false; p.prim = item; p.cur = 'primary'; }
    p.money -= pr; p.sp2 = (p.sp2 || 0) + 1; return true;
  }
  // Гонка вооружений: выдать оружие по уровню
  ggArm(p) {
    const w = GG_LADDER[Math.min(p.gg, GG_LADDER.length - 1)];
    p.ko = w === 'knife' ? 1 : 0;
    if (w === 'knife') { p.prim = null; p.sec = 'pistol'; p.cur = 'knife'; }
    else if (WEAPONS[w].slot === 'pistol') { p.prim = null; p.sec = w; p.cur = 'pistol'; }
    else { p.prim = w; p.sec = 'pistol'; p.cur = 'primary'; }
    p.sp2 = (p.sp2 || 0) + 1;
  }
  respawn(p) {
    const c = this.spawnCell(p.team);
    if (this.mode === 'tdm') { p.money = 16000; p.ar = 100; p.hm = 1; }
    Object.assign(p, { x: center(c[0]), z: center(c[1]), yaw: spawnYaw(p.team), pitch: 0, hp: 100, alive: true, cr: false, prot: 1.5, act: 0, actP: 0 });
    if (this.mode === 'gungame') this.ggArm(p);
    p.cur = p.ko ? 'knife' : p.prim ? 'primary' : 'pistol'; p.sp++;
    if (p.bot) botRoundStart(this, p, Math.random() * 5 | 0, true);
  }
  update(dt) {
    this.time += dt;
    if (this.ph === 'lobby' || this.ph === 'over') return;
    this.tm -= dt;
    if (this.ph === 'freeze') { if (this.tm <= 0) { this.ph = 'live'; this.tm = this.M.roundTime || ROUND_TIME; this.events.push(['go']); } }
    else if (this.ph === 'end') { if (this.tm <= 0) { if (Math.max(...this.sc) >= this.M.winTo) { this.ph = 'over'; this.winner = this.sc[0] > this.sc[1] ? 0 : 1; this.events.push(['over', this.winner]); } else this.newRound(); } }
    if (this.ph === 'live' || this.ph === 'end') for (const p of this.players.values()) if (p.bot && p.alive && !p.dummy) updateBot(this, p, dt);
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i]; stepNade(n, dt); n.t -= dt;
      if (n.t <= 0 || (n.type === 'molly' && n.y <= .061 && n.t < NADE_FUSE.molly - .15)) { this.nades.splice(i, 1); this.detonate(n); }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) { const s = this.smokes[i]; s.t -= dt; s.age += dt; if (s.t <= 0) this.smokes.splice(i, 1); }
    this.updateFires(dt);
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i]; d.t -= dt; d.next -= dt;
      if (d.next <= 0) { d.next = .6 + Math.random() * 1.6; const n = 1 + (Math.random() * 3 | 0); this.events.push(['dc', +d.x.toFixed(1), +d.z.toFixed(1), d.w, n]); botFakeHear(this, d); }
      if (d.t <= 0) this.decoys.splice(i, 1);
    }
    for (const p of this.players.values()) if (p.prot > 0) p.prot = Math.max(0, p.prot - dt);
    if (this.ph !== 'live') return;
    if (!this.M.rounds) return this.updateFlow(dt);
    if (this.mode === 'bomb') { const r = this.updateBomb(dt); if (r) return; }
    if (this.mode === 'capture') for (const s of ['a', 'b']) {
      let atk = 0, def = 0;
      for (const p of this.players.values()) if (p.alive && siteOf(p.x, p.z) === s) p.team === 0 ? atk++ : def++;
      if (atk > 0 && def === 0) {
        if (this.capWarn[s] < this.time - 6) { this.events.push(['msg', 'Террористы захватывают точку ' + s.toUpperCase() + '!']); this.capWarn[s] = this.time; }
        this.cap[s] += dt / CAP_TIME;
      } else if (atk === 0) this.cap[s] = Math.max(0, this.cap[s] - dt / 20);
      if (this.cap[s] >= 1) return this.endRound(0, 'Точка ' + s.toUpperCase() + ' захвачена');
    }
    const planted = this.bomb && this.bomb.st === 'planted';
    const alive = [0, 1].map(t => [...this.players.values()].some(p => p.team === t && p.alive));
    if (!alive[0] && !planted) return this.endRound(1, this.mode === 'duel' ? 'Противник уничтожен' : 'Все террористы уничтожены');
    if (!alive[1]) return this.endRound(0, this.mode === 'duel' ? 'Противник уничтожен' : 'Весь спецназ уничтожен');
    if (this.tm <= 0 && !planted) return this.endRound(1, this.mode === 'bomb' ? 'Время вышло — бомба не заложена' : this.mode === 'duel' ? 'Время вышло' : 'Время вышло — точки удержаны');
  }
  // Режимы без раундов: возрождение, счёт, конец по времени
  updateFlow(dt) {
    for (const p of this.players.values()) {
      if (p.dummy) {
        const d = p.dummy;
        if (!p.alive) { d.down -= dt; if (d.down <= 0) this.placeDummy(p); }
        else if (d.amp) { d.ph += dt * 1.3; const nx = d.ox + Math.sin(d.ph) * d.amp; const q = { x: p.x, z: p.z }; moveCircle(q, nx - p.x, 0, RADIUS); p.mv = Math.abs(q.x - p.x) / dt; p.x = q.x; }
        continue;
      }
      if (!p.alive && this.M.respawn) { p.resp -= dt; if (p.resp <= 0) this.respawn(p); }
    }
    if (this.mode === 'tdm' && Math.max(...this.sc) >= this.M.killsTo) return this.finish(this.sc[0] > this.sc[1] ? 0 : 1);
    if (this.tm <= 0) {
      if (this.mode === 'training') { this.ph = 'over'; this.winner = 0; this.events.push(['over', 0, this.stat]); return; }
      if (this.mode === 'gungame') { const lead = [...this.players.values()].filter(p => !p.dummy).sort((a, b) => b.gg - a.gg || b.k - a.k)[0]; return this.finish(lead ? lead.team : 0, lead && lead.id); }
      return this.finish(this.sc[0] === this.sc[1] ? -1 : this.sc[0] > this.sc[1] ? 0 : 1);
    }
  }
  finish(win, who) { this.ph = 'over'; this.winner = win; this.events.push(['over', win, who || null]); }
  // ---- Бомба ----
  dropBomb(p) {
    if (!p.bomb || !this.bomb) return;
    p.bomb = 0; Object.assign(this.bomb, { st: 'dropped', x: p.x, z: p.z, by: null });
    this.events.push(['bomb', 'drop', p.id]);
  }
  updateBomb(dt) {
    const b = this.bomb; if (!b) return false;
    for (const p of this.players.values()) {
      if (!p.alive) { p.act = 0; p.actP = 0; continue; }
      if (b.st === 'carried' && p.bomb) { b.x = p.x; b.z = p.z; }
      if (b.st === 'dropped' && p.team === 0 && Math.hypot(p.x - b.x, p.z - b.z) < 1.1) { p.bomb = 1; b.st = 'carried'; b.by = p.id; this.events.push(['bomb', 'pick', p.id]); }
      // Закладка
      if (b.st === 'carried' && p.bomb && p.use && siteOf(p.x, p.z) && p.y0 !== false) {
        p.act = 1; p.actP += dt / PLANT_TIME;
        if (p.actP >= 1) {
          p.act = 0; p.actP = 0; p.bomb = 0; Object.assign(b, { st: 'planted', x: p.x, z: p.z, t: BOMB_TIME, by: p.id, site: siteOf(p.x, p.z) });
          this.tm = BOMB_TIME; p.money = Math.min(16000, p.money + 300);
          this.events.push(['bomb', 'plant', p.id, +b.x.toFixed(2), +b.z.toFixed(2), b.site]);
          for (const q of this.players.values()) if (q.bot && q.ai) q.ai.bombKnown = true;
        }
      } else if (p.act === 1) { p.act = 0; p.actP = 0; }
      // Обезвреживание
      if (b.st === 'planted' && p.team === 1 && p.use && Math.hypot(p.x - b.x, p.z - b.z) < 1.7) {
        if (p.act !== 2) { p.act = 2; p.actP = 0; this.events.push(['bomb', 'defstart', p.id]); }
        p.actP += dt / (p.kit ? DEFUSE_KIT : DEFUSE_TIME);
        if (p.actP >= 1) { p.act = 0; p.actP = 0; b.st = 'defused'; p.money = Math.min(16000, p.money + 300); this.events.push(['bomb', 'defuse', p.id]); this.endRound(1, 'Бомба обезврежена'); return true; }
      } else if (p.act === 2) { p.act = 0; p.actP = 0; }
    }
    if (b.st === 'planted') {
      b.t -= dt; this.tm = b.t;
      if (b.t <= 0) {
        b.st = 'exploded'; this.events.push(['bomb', 'boom', null, +b.x.toFixed(2), +b.z.toFixed(2)]);
        for (const v of this.players.values()) {
          if (!v.alive) continue; const d = Math.hypot(v.x - b.x, v.z - b.z);
          if (d < 16) { v.hp = 0; v.alive = false; v.d++; this.events.push(['k', b.by || v.id, v.id, 'bomb', 0]); }
          else if (d < 26) this.damage(v, this.players.get(b.by) || v, 120 * (1 - (d - 16) / 10), false, 'bomb', true);
        }
        this.endRound(0, 'Бомба взорвалась'); return true;
      }
    }
    return false;
  }
  updateFires(dt) {
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t -= dt;
      if (this.smokes.some(s => Math.hypot(s.x - f.x, s.z - f.z) < SMOKE_R + 1)) { f.t = 0; this.events.push(['fx', f.id]); }
      if (f.t <= 0) { this.fires.splice(i, 1); continue; }
      const owner = this.players.get(f.owner) || { id: f.owner, x: f.x, z: f.z, k: 0, money: 0, team: f.team };
      for (const v of this.players.values()) {
        if (!v.alive || (v.team === f.team && v.id !== f.owner)) continue;
        if (Math.hypot(v.x - f.x, v.z - f.z) < FIRE_R) this.damage(v, owner, WEAPONS.molly.dmg * dt, false, 'molly', true);
      }
    }
  }
  endRound(win, why) {
    this.sc[win]++; this.ph = 'end'; this.tm = END_TIME;
    for (const p of this.players.values()) { p.act = 0; p.actP = 0; p.use = false; }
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
    if (!this.M.free) p[f]--;
    const n = { id: ++this.nadeSeq, type, x: o[0], y: Math.max(.2, Math.min(2.2, o[1])), z: o[2], vx: v[0], vy: v[1], vz: v[2], t: NADE_FUSE[type], owner: p.id, team: p.team, w: p.prim || p.sec || 'pistol' };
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
    } else if (n.type === 'smoke') {
      this.smokes.push({ x: n.x, z: n.z, t: SMOKE_TIME, age: 0 });
      for (const f of this.fires) if (Math.hypot(f.x - n.x, f.z - n.z) < SMOKE_R + 1) { f.t = 0; }
    } else if (n.type === 'molly') {
      if (n.y < 1.2 && !this.smokes.some(s => Math.hypot(s.x - n.x, s.z - n.z) < SMOKE_R)) this.fires.push({ id: n.id, x: n.x, z: n.z, t: FIRE_TIME, owner: n.owner, team: n.team });
      else this.events.push(['fx', n.id]);
    } else if (n.type === 'decoy') this.decoys.push({ x: n.x, z: n.z, t: 12, next: .3, w: n.w, team: n.team, id: n.owner });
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
    if (p.ko) return;
    const wkey = m.w === 'pistol' ? (p.sec || 'pistol') : p.prim; if (!wkey) return;
    const v = m.hit ? this.players.get(m.hit) : null;
    this.shotResult(p, m.o, m.d, m.t, v && v.alive && v.team !== p.team ? v : null, !!m.head, wkey, 1, !m.head && !!m.legs);
  }
  shotResult(p, o, d, t, hit, head, wkey, mul = 1, legs = false) {
    const e = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    if (!(m_quiet(this, p, wkey))) this.events.push(['tr', p.id, +o[0].toFixed(2), +o[1].toFixed(2), +o[2].toFixed(2), +e[0].toFixed(2), +e[1].toFixed(2), +e[2].toFixed(2), wkey, hit ? 1 : 0]);
    if (!p.bot && this.mode === 'training') { this.stat.shots++; if (hit) { this.stat.hits++; if (head) this.stat.heads++; } }
    botHear(this, p);
    if (hit) { const w = WEAPONS[wkey]; const fall = w.fall ? Math.max(w.fallMin, 1 - t / w.fall) : 1; const dmg = w.oneShot && !legs ? 1e4 : w.dmg * (head ? w.head : legs ? .75 : 1) * mul * fall; this.damage(hit, p, dmg, head, wkey); }  // снайперка: голова или тело — всегда насмерть  // голова сильнее, ноги слабее
  }
  damage(v, a, dmg, head, wkey, quiet) {
    if (!v.alive || v.prot > 0) return;
    // Броня: тело гасит 42% (меньше у бронебойного), голову — только шлем и слабее
    const pen = (WEAPONS[wkey] && WEAPONS[wkey].pen) || 0;
    if (v.ar > 0 && (!head || v.hm)) { const absorb = dmg * (head ? .2 : .42) * (1 - pen); v.ar = Math.max(0, v.ar - dmg * .3); dmg -= absorb; }
    v.hp -= dmg;
    if (!quiet || v.hp <= 0) this.events.push(['hit', v.id, +a.x.toFixed(1), +a.z.toFixed(1), a.id, head ? 1 : 0, Math.round(dmg)]);
    if (v.bot && v.ai) { v.ai.alert = { x: a.x, z: a.z, t: this.time }; }
    if (v.hp <= 0) this.kill(v, a, wkey, head);
  }
  kill(v, a, wkey, head) {
    v.hp = 0; v.alive = false; v.d++; v.act = 0; v.actP = 0;
    if (v.bomb) this.dropBomb(v);
    const self = a.id === v.id, team = a.team === v.team && !self;
    if (!self && !team) { a.k++; if (head) a.hs = (a.hs || 0) + 1; a.money = Math.min(16000, a.money + (WEAPONS[wkey] ? WEAPONS[wkey].kill : 300)); }
    this.events.push(['k', a.id, v.id, wkey, head ? 1 : 0]);
    if (v.dummy) { v.dummy.down = .7; return; }
    if (this.M.respawn) v.resp = this.M.respawn;
    if (this.mode === 'tdm' && !self && !team) this.sc[a.team]++;
    if (this.mode === 'gungame') {
      if (!self && !team && this.players.has(a.id)) {
        if (wkey === 'knife' && GG_LADDER[a.gg] === 'knife') return this.finish(a.team, a.id);
        a.gg = Math.min(GG_LADDER.length - 1, a.gg + 1); this.ggArm(a);
        this.events.push(['gg', a.id, a.gg]);
        if (wkey === 'knife' && v.gg > 0) { v.gg--; this.events.push(['gg', v.id, v.gg]); }
      }
      this.sc[0] = Math.max(0, ...[...this.players.values()].filter(p => p.team === 0).map(p => p.gg));
      this.sc[1] = Math.max(0, ...[...this.players.values()].filter(p => p.team === 1).map(p => p.gg));
    }
  }
  snapshot() {
    const r2 = v => Math.round(v * 100) / 100, b = this.bomb;
    return {
      t: 's', ph: this.ph, tm: Math.max(0, Math.round(this.tm * 10) / 10), rd: this.rd, sc: this.sc, cap: [r2(this.cap.a), r2(this.cap.b)], win: this.winner, diff: this.diff, fill: this.fill, map: this.map, mode: this.mode,
      bomb: b ? [b.st, r2(b.x), r2(b.z), r2(b.t), b.by, b.site] : null, fires: this.fires.map(f => [f.id, r2(f.x), r2(f.z), r2(f.t)]),
      pl: [...this.players.values()].map(p => [p.id, p.name, p.team, p.bot ? 1 : 0, r2(p.x), r2(p.z), r2(p.yaw), r2(p.pitch), p.cr ? 1 : 0, Math.ceil(p.hp), Math.ceil(p.ar), p.alive ? 1 : 0, p.money, p.k, p.d, p.prim, p.cur, p.sp, p.sp2 || 0, r2(p.mv || 0), p.sec || 'pistol', p.nh, p.nf, p.ns, p.nt || 'he', p.kn, (p.eq && p.eq[this.wkeyOf(p) === 'knife' ? 'knife' : this.wkeyOf(p)]) || 'none',
        p.nm, p.nd, p.hm, p.kit, p.bomb, p.act, r2(p.actP), p.gg, p.ko, p.prot > 0 ? 1 : 0, p.lk, p.rk, p.hs || 0, p.dummy ? 1 : 0, Math.max(0, Math.ceil(p.resp || 0)), (p.st && p.st[this.wkeyOf(p)]) || '', p.fc || ''])
    };
  }
}
export const SNAP_KEYS = ['id', 'name', 'team', 'bot', 'x', 'z', 'yaw', 'pitch', 'cr', 'hp', 'ar', 'alive', 'money', 'k', 'd', 'prim', 'cur', 'sp', 'sp2', 'mv', 'sec', 'nh', 'nf', 'ns', 'nt', 'kn', 'sk', 'nm', 'nd', 'hm', 'kit', 'bomb', 'act', 'actP', 'gg', 'ko', 'pr', 'lk', 'rk', 'hs', 'dm', 'resp', 'stk', 'fc'];
// дробь: один трассер на выстрел, а не на каждую дробинку
function m_quiet(g, p, wkey) { const w = WEAPONS[wkey]; if (!w || !w.pellets) return false; const k = p.id + ':' + g.time.toFixed(3); if (g._pq === k) return true; g._pq = k; return false; }
export { SITES, CS };
