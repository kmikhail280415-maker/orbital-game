// Прогресс игрока на этом устройстве: опыт и звания, ежедневные задания, статистика, рекорды
const KEY = 'rubezh-prog';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const P = Object.assign({ xp: 0, st: {}, wk: {}, q: null, rec: [], best: {} }, load());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };

export const RANKS = ['Новобранец', 'Рядовой', 'Ефрейтор', 'Младший сержант', 'Сержант', 'Старший сержант', 'Старшина', 'Прапорщик', 'Младший лейтенант', 'Лейтенант', 'Старший лейтенант', 'Капитан', 'Майор', 'Подполковник', 'Полковник', 'Генерал-майор', 'Генерал-лейтенант', 'Генерал-полковник', 'Маршал'];
// Сколько опыта нужно для звания i
export const rankXP = i => Math.round(120 * i * (i + 1) / 2 + 30 * i * i * (i > 8 ? 1 : 0));
export function rankOf(xp = P.xp) { let r = 0; while (r + 1 < RANKS.length && xp >= rankXP(r + 1)) r++; return r; }
export const rankName = r => RANKS[Math.max(0, Math.min(RANKS.length - 1, r))];
export const state = () => P;

// Значок звания (svg): шевроны и звёзды
export function rankIcon(r, size = 28) {
  const c = r < 8 ? '#c9b48a' : r < 15 ? '#ffcf4a' : '#ff8a3a';
  let inner = '';
  if (r < 8) { const n = Math.min(4, r % 4 + 1); for (let i = 0; i < n; i++) inner += `<path d="M6 ${22 - i * 5}l10-6 10 6v3l-10-6-10 6z" fill="${c}"/>`; if (r >= 4) inner += `<circle cx="16" cy="5" r="2.5" fill="${c}"/>`; }
  else { const n = (r - 8) % 4 + 1; inner += `<rect x="4" y="3" width="24" height="26" rx="3" fill="none" stroke="${c}" stroke-width="2"/>`; for (let i = 0; i < n; i++) inner += `<path transform="translate(${8 + (i % 2) * 8 - (n === 1 ? -4 : 0)},${7 + Math.floor(i / 2) * 9})" d="M4 0l1.2 2.6 2.8.3-2.1 1.9.6 2.8L4 6.2 1.5 7.6l.6-2.8L0 2.9l2.8-.3z" fill="${c}"/>`; if (r >= 12) inner += `<path d="M6 26h20" stroke="${c}" stroke-width="2"/>`; }
  return `<svg class="rk" width="${size}" height="${size}" viewBox="0 0 32 32">${inner}</svg>`;
}

// ---- Ежедневные задания ----
const POOL = [
  { id: 'k10', t: 'Убейте 10 противников', type: 'kill', n: 10, r: 60 },
  { id: 'k25', t: 'Убейте 25 противников', type: 'kill', n: 25, r: 120 },
  { id: 'h5', t: 'Сделайте 5 убийств в голову', type: 'head', n: 5, r: 80 },
  { id: 'h12', t: 'Сделайте 12 убийств в голову', type: 'head', n: 12, r: 150 },
  { id: 'kn2', t: 'Убейте 2 противников ножом', type: 'knife', n: 2, r: 120 },
  { id: 'r5', t: 'Выиграйте 5 раундов', type: 'round', n: 5, r: 70 },
  { id: 'm1', t: 'Выиграйте матч', type: 'match', n: 1, r: 120 },
  { id: 'p2', t: 'Заложите бомбу 2 раза', type: 'plant', n: 2, r: 90 },
  { id: 'd1', t: 'Обезвредьте бомбу', type: 'defuse', n: 1, r: 100 },
  { id: 'nk', t: 'Убейте противника гранатой или огнём', type: 'nade', n: 1, r: 90 },
  { id: 'sn3', t: 'Убейте 3 противников из снайперской винтовки', type: 'sniper', n: 3, r: 100 },
  { id: 'pi5', t: 'Убейте 5 противников из пистолета', type: 'pistol', n: 5, r: 90 },
  { id: 'tr40', t: 'Наберите 40 попаданий на тренировке', type: 'train', n: 40, r: 70 },
  { id: 'gg', t: 'Сыграйте «Гонку вооружений» до конца', type: 'mode_gungame', n: 1, r: 80 },
  { id: 'tdm', t: 'Сыграйте «Бой насмерть» до конца', type: 'mode_tdm', n: 1, r: 80 },
  { id: 'duel', t: 'Выиграйте раунд в дуэли', type: 'duelround', n: 1, r: 60 },
];
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function rollQuests() {
  const day = today();
  if (P.q && P.q.day === day) return;
  let h = 0; for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pool = POOL.slice(), list = [];
  for (let i = 0; i < 3; i++) { h = (h * 1103515245 + 12345) >>> 0; list.push(pool.splice(h % pool.length, 1)[0].id); }
  P.q = { day, list: list.map(id => ({ id, p: 0, done: false })) };
  save();
}
export function quests() { rollQuests(); return P.q.list.map(q => ({ ...POOL.find(x => x.id === q.id), p: q.p, done: q.done })); }
export const msUntilReset = () => { const d = new Date(), n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return n - d; };

// Обратные вызовы в игру: кредиты и всплывающие сообщения
let H = { coins: () => {}, note: () => {} };
export function hooks(h) { H = Object.assign(H, h); }

function bump(type, n = 1) {
  rollQuests();
  for (const q of P.q.list) {
    const d = POOL.find(x => x.id === q.id); if (!d || q.done || d.type !== type) continue;
    q.p = Math.min(d.n, q.p + n);
    if (q.p >= d.n) { q.done = true; H.coins(d.r, 'задание выполнено'); H.note('Задание выполнено: ' + d.t + ' (+' + d.r + ' кр.)'); addXP(40); }
  }
}
export function addXP(n) {
  const before = rankOf(); P.xp += Math.round(n); save();
  const after = rankOf();
  if (after > before) H.note('Новое звание: ' + rankName(after) + '!', true);
  return after;
}
const inc = (k, n = 1) => { P.st[k] = (P.st[k] || 0) + n; };

// ---- Счёт текущего матча ----
let match = null;
export function matchStart(mode, map) { match = { mode, map, k: 0, d: 0, h: 0, t0: Date.now() }; inc('played'); save(); }

const PISTOLS = ['pistol', 'beretta', 'fiveseven', 'kobra'];
export function onKill(mine, myDeath, wk, head, victim) {
  if (victim && victim.dummy) { if (mine) { inc('trainHits'); if (head) inc('trainHeads'); } save(); return; }
  if (mine && !myDeath) {
    inc('kills'); if (head) inc('heads'); P.wk[wk] = (P.wk[wk] || 0) + 1;
    if (match) { match.k++; if (head) match.h++; }
    addXP(10 + (head ? 5 : 0) + (wk === 'knife' ? 15 : 0));
    bump('kill'); if (head) bump('head'); if (wk === 'knife') bump('knife');
    if (wk === 'he' || wk === 'molly') bump('nade');
    if (wk === 'sniper' || wk === 'dmr') bump('sniper');
    if (PISTOLS.includes(wk)) bump('pistol');
  }
  if (myDeath) { inc('deaths'); if (match) match.d++; }
  save();
}
export function onRound(win) { if (win) { inc('rounds'); addXP(20); bump('round'); if (match && match.mode === 'duel') bump('duelround'); } save(); }
export function onBomb(kind) { if (kind === 'plant') { inc('plants'); addXP(25); bump('plant'); } if (kind === 'defuse') { inc('defuses'); addXP(35); bump('defuse'); } save(); }
// Конец матча: won — true/false/null (ничья); extra — для тренировки {shots,hits,heads}
export function onOver(won, mode, extra) {
  if (mode === 'training' && extra) {
    const acc = extra.shots ? Math.round(extra.hits / extra.shots * 100) : 0;
    const b = P.best.training || { hits: 0 };
    const rec = extra.hits > (b.hits || 0);
    if (rec) P.best.training = { hits: extra.hits, heads: extra.heads, acc, date: today() };
    addXP(extra.hits * 2); bump('train', extra.hits);
    save(); return { acc, rec };
  }
  inc('matches'); if (won) { inc('wins'); bump('match'); }
  if (mode === 'gungame') bump('mode_gungame'); if (mode === 'tdm') bump('mode_tdm');
  addXP(won ? 120 : 40);
  if (match) {
    P.rec.push({ mode, map: match.map, k: match.k, d: match.d, h: match.h, won: !!won, date: today() });
    P.rec.sort((a, b) => b.k - a.k || a.d - b.d); P.rec = P.rec.slice(0, 15);
    if (match.k > (P.best.kills || 0)) P.best.kills = match.k;
  }
  match = null; save();
}
