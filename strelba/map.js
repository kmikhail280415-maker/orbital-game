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
