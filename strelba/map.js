// Карта, столкновения, лучи и поиск пути
import { MAPS, MAP_IDS } from './mapdata.js';
export { MAPS, MAP_IDS };

export const CS = 2;                 // размер клетки в метрах
export const HEIGHTS = { '#': 4.2, 'H': 2.2, 'c': 1.05 };
export let MAP_ID = 'desert', MAP = MAPS.desert.rows, GW = 40, GH = 40;
export let SPAWN = [[], []], SITES = { a: [], b: [] }, SITE_CENTER = {}, MID = [];

export const cellAt = (cx, cz) => (cx < 0 || cz < 0 || cx >= GW || cz >= GH) ? '#' : MAP[cz][cx];
export const blockH = (cx, cz) => HEIGHTS[cellAt(cx, cz)] || 0;
export const solid = (cx, cz) => blockH(cx, cz) > 0;
export const toCell = v => Math.floor(v / CS);
export const center = c => c * CS + CS / 2;

function collect(chars) {
  const out = [];
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) if (chars.includes(MAP[z][x])) out.push([x, z]);
  return out;
}
// Переключить карту (на хосте и у клиентов одинаково)
export function setMap(id) {
  if (!MAPS[id]) id = 'desert';
  MAP_ID = id; MAP = MAPS[id].rows; GW = MAP[0].length; GH = MAP.length;
  SPAWN = [collect('T'), collect('D')];   // 0 — атака, 1 — защита
  SITES = { a: collect('a'), b: collect('b') };
  SITE_CENTER = {};
  for (const k of ['a', 'b']) {
    const s = SITES[k]; let sx = 0, sz = 0; for (const [x, z] of s) { sx += x; sz += z; }
    SITE_CENTER[k] = { x: sx / s.length * CS + CS / 2, z: sz / s.length * CS + CS / 2 };
  }
  MID = MAPS[id].mid.filter(([x, z]) => !solid(x, z));
  return id;
}
setMap('desert');
export const siteOf = (x, z) => { const c = cellAt(toCell(x), toCell(z)); return c === 'a' || c === 'b' ? c : null; };

// Луч против блоков карты (с учётом высоты) и пола. Возвращает расстояние.
export function rayWorld(ox, oy, oz, dx, dy, dz, maxT) {
  let t = 0;
  let cx = toCell(ox), cz = toCell(oz);
  const stepX = dx > 0 ? 1 : -1, stepZ = dz > 0 ? 1 : -1;
  const tDX = dx !== 0 ? Math.abs(CS / dx) : Infinity, tDZ = dz !== 0 ? Math.abs(CS / dz) : Infinity;
  let tMX = dx !== 0 ? ((dx > 0 ? (cx + 1) * CS - ox : ox - cx * CS) / Math.abs(dx)) : Infinity;
  let tMZ = dz !== 0 ? ((dz > 0 ? (cz + 1) * CS - oz : oz - cz * CS) / Math.abs(dz)) : Infinity;
  const tFloor = dy < 0 ? -oy / dy : Infinity;
  const lim = Math.min(maxT, tFloor);
  for (let i = 0; i < 200; i++) {
    const tExit = Math.min(tMX, tMZ);
    const h = blockH(cx, cz);
    if (h > 0) {
      const yA = oy + dy * t, yB = oy + dy * Math.min(tExit, lim);
      if (yA < h) return Math.min(t, lim);
      if (yB < h) return Math.min((h - oy) / dy, lim);
    }
    if (tExit >= lim) return lim;
    t = tExit;
    if (tMX < tMZ) { tMX += tDX; cx += stepX; } else { tMZ += tDZ; cz += stepZ; }
  }
  return lim;
}

// Движение круга с разрешением столкновений по осям
export function moveCircle(p, dx, dz, r) {
  p.x += dx; resolve(p, r, 'x', dx);
  p.z += dz; resolve(p, r, 'z', dz);
}
function resolve(p, r, axis, d) {
  const x0 = toCell(p.x - r), x1 = toCell(p.x + r), z0 = toCell(p.z - r), z1 = toCell(p.z + r);
  for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
    if (!solid(cx, cz)) continue;
    const nx = Math.max(cx * CS, Math.min(p.x, cx * CS + CS)), nz = Math.max(cz * CS, Math.min(p.z, cz * CS + CS));
    const ddx = p.x - nx, ddz = p.z - nz;
    if (ddx * ddx + ddz * ddz >= r * r) continue;
    if (axis === 'x') p.x = d > 0 ? cx * CS - r - 1e-4 : cx * CS + CS + r + 1e-4;
    else p.z = d > 0 ? cz * CS - r - 1e-4 : cz * CS + CS + r + 1e-4;
  }
}

// Поиск пути (8 направлений, без срезания углов)
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function findPath(fx, fz, tx, tz) {
  const s = toCell(fx) + toCell(fz) * GW, g = tx + tz * GW;
  if (s === g) return [];
  const prev = new Int32Array(GW * GH).fill(-1); prev[s] = s;
  const q = [s]; let qi = 0;
  while (qi < q.length) {
    const c = q[qi++]; if (c === g) break;
    const x = c % GW, z = (c / GW) | 0;
    for (const [ax, az] of DIRS) {
      const nx = x + ax, nz = z + az;
      if (solid(nx, nz)) continue;
      if (ax && az && (solid(x + ax, z) || solid(x, z + az))) continue;
      const n = nx + nz * GW; if (prev[n] !== -1) continue;
      prev[n] = c; q.push(n);
    }
  }
  if (prev[g] === -1) return null;
  const path = []; let c = g;
  while (c !== s) { path.push({ x: center(c % GW), z: center((c / GW) | 0) }); c = prev[c]; }
  return path.reverse();
}
// Можно ли пройти по прямой (проверка тремя параллельными лучами)
export function walkable(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 1e-3) return true;
  const nx = -dz / L * .42, nz = dx / L * .42;
  for (const k of [-1, 0, 1]) {
    const n = Math.ceil(L / .5);
    for (let i = 0; i <= n; i++) { const t = i / n; if (solid(toCell(ax + dx * t + nx * k), toCell(az + dz * t + nz * k))) return false; }
  }
  return true;
}

// ---------- Свои карты (редактор) ----------
export const MAP_CHARS = '.#HcTDab';
export function registerMap(id, def) { MAPS[id] = def; if (!def.hidden && !MAP_IDS.includes(id)) MAP_IDS.push(id); }
export function unregisterMap(id) { delete MAPS[id]; const i = MAP_IDS.indexOf(id); if (i >= 0) MAP_IDS.splice(i, 1); }
export const mapHash = rows => { let h = 5381; for (const r of rows) for (const ch of r) h = (h * 33 + ch.charCodeAt(0)) >>> 0; return 'u' + h.toString(36); };
// Проверка карты: размеры, стены по краю, спавны и точки, всё ли достижимо
export function analyzeMap(rows) {
  const err = [], H = 40, W = 40;
  if (!Array.isArray(rows) || rows.length !== H || rows.some(r => typeof r !== 'string' || r.length !== W || [...r].some(ch => !MAP_CHARS.includes(ch)))) return { ok: false, err: ['Карта должна быть 40×40 из допустимых клеток'] };
  const at = (x, z) => rows[z][x], solidC = ch => ch === '#' || ch === 'H' || ch === 'c';
  for (let i = 0; i < W; i++) if (at(i, 0) !== '#' || at(i, H - 1) !== '#' || at(0, i) !== '#' || at(W - 1, i) !== '#') { err.push('По краю карты должна быть стена'); break; }
  const cnt = {}; for (const r of rows) for (const ch of r) cnt[ch] = (cnt[ch] || 0) + 1;
  if ((cnt.T || 0) < 5) err.push('Спавн атаки (T): нужно хотя бы 5 клеток');
  if ((cnt.D || 0) < 5) err.push('Спавн защиты (D): нужно хотя бы 5 клеток');
  if ((cnt.a || 0) < 4) err.push('Точка A: нужно хотя бы 4 клетки');
  if ((cnt.b || 0) < 4) err.push('Точка B: нужно хотя бы 4 клетки');
  let start = null; for (let z = 0; z < H && !start; z++) for (let x = 0; x < W; x++) if (at(x, z) === 'T') { start = [x, z]; break; }
  const dist = new Map(), q = [];
  if (start) { dist.set(start[0] + start[1] * W, 0); q.push(start); }
  for (let i = 0; i < q.length; i++) { const [x, z] = q[i], d = dist.get(x + z * W); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H || solidC(at(nx, nz)) || dist.has(nx + nz * W)) continue; dist.set(nx + nz * W, d + 1); q.push([nx, nz]); } }
  const near = ch => { let m = Infinity; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (at(x, z) === ch) m = Math.min(m, dist.has(x + z * W) ? dist.get(x + z * W) : Infinity); return m; };
  if (start) for (const [ch, nm] of [['D', 'спавн защиты'], ['a', 'точку A'], ['b', 'точку B']]) if (cnt[ch] && near(ch) === Infinity) err.push('Из спавна атаки нельзя дойти на ' + nm);
  const free = rows.reduce((s, r) => s + [...r].filter(ch => !solidC(ch)).length, 0);
  if (start && dist.size < free) err.push('Есть отрезанные участки: ' + (free - dist.size) + ' клеток');
  // «середина» для ботов: доступные клетки ближе всего к центру между спавнами
  const mid = [...dist.keys()].map(k => [k % W, (k / W) | 0]).filter(([x, z]) => at(x, z) === '.').sort((a, b) => Math.hypot(a[0] - 19.5, a[1] - 19.5) - Math.hypot(b[0] - 19.5, b[1] - 19.5)).filter((c, i) => i % 7 === 0).slice(0, 5);
  return { ok: !err.length, err, mid, len: start ? { a: near('a'), b: near('b'), D: near('D') } : null };
}
