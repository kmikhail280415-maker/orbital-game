// Boot, screens, input and the frame loop.
import { Gfx, clamp } from './gfx.js';
import { Fx } from './fx.js';
import { Assets } from './assets.js';
import { Sound } from './audio.js';
import { Game } from './game.js';
import { SECTORS, UPGRADES, COST, PAINTS, ENDING, OLD, OLD2, OLD3, PROLOGUE } from './levels.js';
import { SHIPS } from './ships.js';
import { AWARDS, BOONS, CONTRACTS, ATLAS, offer, route, rng, seedOf, today } from './meta.js';
import { SIZES } from './manifest.js';

const $ = i => document.getElementById(i), show = (e, v = true) => { (typeof e === 'string' ? $(e) : e).hidden = !v; };
const KEY = 'iskra-save-1', DEF = { bank: 0, up: { laser: 0, shield: 0, missile: 0, engine: 0, magnet: 0, wing: 0 }, own: [0], paint: 0, open: 0, best: {}, rank: {}, endless: 0, done: false, mus: 70, sfx: 80, dif: 1, q: 0, auto: true, shake: !matchMedia('(prefers-reduced-motion:reduce)').matches, seen: false, prol: false, vib: true, v: 4, ship: 'player', ships: ['player'], stat: {}, aw: {}, runs: [], con: null, conN: 0, daily: {}, rush: 0, last: 0 };
const LAST = SECTORS.length - 1;
/** earlier releases had five, eight and eleven sectors: move results to the new places */
function upgrade(s) {
  const move = T => { const mv = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [T[k] ?? k, v])); s.best = mv(s.best); s.rank = mv(s.rank); s.open = T[s.open || 0] ?? 0; s.last = T[s.last || 0] ?? 0; };
  if (!s.v) { move(OLD); if (s.endless) s.runs = [{ s: s.endless }]; s.v = 2; } if (s.v === 2) { move(OLD2); s.last = 3; s.prol = !!s.seen; s.v = 3; } if (s.v === 3) { move(OLD3); s.v = 4; } }
let save = structuredClone(DEF); try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (localStorage.getItem(KEY) && !(s.v >= 4)) upgrade(s); save = { ...save, ...s, up: { ...save.up, ...s.up } }; } catch { }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { } };
const fmt = n => Math.round(n).toLocaleString('ru-RU'), GEM = '<svg viewBox="0 0 16 20"><path d="M8 0l6 7-6 13L2 7z"/></svg>';
const coarse = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', coarse);
const autoQ = coarse ? ((navigator.deviceMemory || 4) >= 6 || /iPhone|iPad|Mac/.test(navigator.userAgent) ? 1 : 0) : 2;
const quality = () => save.q ? save.q - 1 : autoQ;

const canvas = $('c'), snd = new Sound(); snd.vm = save.mus / 100; snd.vs = save.sfx / 100;
let gfx, fx, assets, game, cur = null, paused = false, stack = [], booted = false;

// ---- screens ---------------------------------------------------------------
const SCR = ['load', 'title', 'map', 'modes', 'awards', 'atlas', 'boon', 'run', 'hang', 'set', 'pause', 'res', 'dead', 'end'];
function go(n) { cur = n; if (n) for (const e of ['card', 'tip', 'warn']) show(e, false); for (const s of SCR) show(s, s === n); if (n === 'title') title(); if (n === 'map') map(); if (n === 'modes') modes(); if (n === 'awards') awards(); if (n === 'atlas') atlas(); if (n === 'hang') hangar(); if (n === 'set') settings(); if (game) game.view = ['title', 'map', 'modes', 'awards', 'atlas'].includes(n) ? 'menu' : n === 'hang' ? 'hangar' : game.view; }
const push = n => { stack.push(cur); snd.play('ui'); go(n); }, back = () => { snd.play('ui'); const p = stack.pop() || 'title'; if (cur === 'hang' && p !== 'title') game.view = 'play'; go(p); if (p === null) resume(); };
document.querySelectorAll('.back').forEach(b => b.onclick = back);
/** one picture out of a horizontal sheet, cropped like background-size: cover */
const pic = (f, i, n, w, h) => `<svg class="pic" viewBox="${i * w} 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="assets/${f}.webp" width="${n * w}" height="${h}"/></svg>`, thumb = i => pic('thumbs', i, SECTORS.length, 504, 700), sid = id => SECTORS.findIndex(s => s.id === id);
function contracts() { if (!save.con) { save.con = [0, 1, 2].map(c => ({ c, p: 0 })); save.conN = 3; } return save.con; }
function conHTML() { return contracts().map(q => { const c = CONTRACTS[q.c]; return `<li><b>${c.t}</b><em>${GEM} ${c.g}</em><i><u style="width:${q.p / c.n * 100}%"></u></i></li>`; }).join(''); }
function conTick(id, n) { const L = contracts(); L.forEach((q, i) => { const c = CONTRACTS[q.c]; if (c.s !== id) return; q.p += n; if (q.p < c.n) return; save.bank += c.g; L[i] = { c: save.conN++ % CONTRACTS.length, p: 0 }; store(); awQ.push({ name: 'Контракт выполнен', text: c.t, gem: c.g, con: 1 }); if (awQ.length === 1) awShow(); }); }
function atlas() {
  $('atlasL').innerHTML = ATLAS.map(([n, t], i) => { const ok = save.stat[SECTORS[i].boss[0]] && save.best[i] || save.best[i]; return `<button class="sc" data-i="${i}" style="--a:${SECTORS[i].accent}" ${ok ? '' : 'disabled'}>${pic('titans', i, ATLAS.length, 480, 420)}<b>${ok ? n : 'Не открыт'}</b><span>${ok ? t : `Обитает в секторе «${SECTORS[i].name}»`}</span></button>`; }).join('');
  $('atlasN').textContent = `${ATLAS.filter((_, i) => save.best[i]).length} из ${ATLAS.length}`; $('atlasL').querySelectorAll('button').forEach(b => b.onclick = () => watch(+b.dataset.i));
}
/** fly around a defeated titan */
async function watch(i) {
  if (busy) return; busy = true; stack = []; snd.play('ok'); go(null); const F = gfx.fx, f = to => new Promise(r => { const s = () => { F.fade += Math.sign(to - F.fade) * .07; if (Math.abs(to - F.fade) < .08) { F.fade = to; r(); } else setTimeout(s, 16); }; s(); });
  try { await f(1); await tracks(i); if (game.si !== i) await sector(i); ui.clear(); game.watch(i); ui.clear(); show('hud', false); show('photo'); $('phT').textContent = ATLAS[i][0]; canvas.classList.remove('play'); await new Promise(r => setTimeout(r, 1200)); f(0); } catch (e) { console.error(e); F.fade = 0; game.menu(); go('title'); ui.toast('Не удалось загрузить сектор'); } busy = false;
}
function title() { $('mPlay').textContent = save.open && !save.done ? 'Продолжить полёт' : 'Начать полёт'; const b = Object.values(save.best).reduce((a, x) => a + x, 0); $('conL').innerHTML = conHTML(); $('best').textContent = b ? `Рекорд за все секторы: ${fmt(b)}` : ''; }
function map() {
  $('cards').innerHTML = SECTORS.map((s, i) => `<button class="sc" data-i="${i}" style="--a:${s.accent}" ${i > save.open ? 'disabled' : ''}>${thumb(i)}<b>${s.name}</b><span>${i > save.open ? 'Пройди предыдущий сектор' : s.blurb}</span>${save.best[i] ? `<em>${save.rank[i]} · ${fmt(save.best[i])}</em>` : ''}</button>`).join('');
  $('cards').querySelectorAll('button').forEach(b => b.onclick = () => launch(+b.dataset.i)); $('cards').children[Math.min(save.open, LAST)]?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
function modes() {
  const d = today(), D = save.daily.d === d ? save.daily : {}, way = route(d, SECTORS.length).map(i => SECTORS[i].name).join(', '), ok = save.open >= 1;
  const L = [['endless', 'giant', 'Бесконечный полёт', 'Сектор за сектором, всё труднее. После каждого прыжка выбери одно усиление из трёх.', save.runs[0] ? `Рекорд ${fmt(save.runs[0].s)}` : ''], ['daily', 'city', 'Маршрут дня', `Сегодня: ${way}. Для всех один и тот же, завтра будет другой.`, D.best ? `Сегодня ${fmt(D.best)}` : ''], ['rush', 'armada', 'Турнир титанов', 'Четырнадцать титанов подряд, без передышки. Усиления между боями.', save.rush ? `Лучшее время ${mmss(save.rush)}` : '']];
  $('modeCards').innerHTML = L.map(([m, t, n, x, b]) => `<button class="sc" data-m="${m}" style="--a:#ffd27a" ${ok ? '' : 'disabled'}>${thumb(sid(t))}<b>${n}</b><span>${ok ? x : 'Сначала пройди первый сектор'}</span>${b ? `<em>${b}</em>` : ''}</button>`).join('');
  $('modeCards').querySelectorAll('button').forEach(b => b.onclick = () => begin(b.dataset.m)); $('runs').innerHTML = save.runs.length ? '<h3>Лучшие бесконечные полёты</h3><ol>' + save.runs.map(x => `<li><b>${fmt(x.s)}</b>${x.n ? ` прыжков: ${x.n}` : ''}${x.d ? `, ${x.d.split('-').reverse().join('.')}` : ''}</li>`).join('') + '</ol>' : '';
}
const mmss = t => `${t / 60 | 0}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function awards() { $('conA').innerHTML = conHTML(); const n = AWARDS.filter(a => save.aw[a.id]).length; $('awN').textContent = `${n} из ${AWARDS.length}`; $('awL').innerHTML = AWARDS.map(a => { const h = save.aw[a.id], c = Math.min(a.n || 1, save.stat[a.id] || 0); return `<li class="${h ? 'on' : ''}"><svg viewBox="0 0 32 32"><path d="M16 2l3.400 9.800L29 15l-9.600 3.300L16 30l-3.400-11.700L3 15l9.600-3.200z"/></svg><div><b>${a.name}</b><span>${a.text}</span>${a.n && !h ? `<i><u style="width:${c / a.n * 100}%"></u></i>` : ''}</div><em>${h ? 'Получено' : GEM + ' ' + a.gem}</em></li>`; }).join(''); }
function award(id) { const a = AWARDS.find(x => x.id === id); if (!a || save.aw[id]) return; save.aw[id] = 1; save.bank += a.gem; store(); awQ.push(a); if (awQ.length === 1) awShow(); }
const awQ = []; function awShow() { const a = awQ[0]; if (!a) return; const e = $('award'); e.querySelector('small').textContent = a.con ? 'Контракт' : 'Достижение'; e.querySelector('b').textContent = a.con ? a.text : a.name; e.querySelector('span').innerHTML = `${a.con ? 'Выполнен' : a.text + '.'} ${GEM} +${a.gem}`; show(e, false); void e.offsetWidth; show(e); snd.play('power', { v: .6, r: 1.2 }); setTimeout(() => { show(e, false); awQ.shift(); awShow(); }, 4200); }
function stat(id, n = 1) { conTick(id, n); save.stat[id] = (save.stat[id] || 0) + n; const a = AWARDS.find(x => x.id === id); if (a && !save.aw[id] && save.stat[id] >= (a.n || 1)) award(id); }

// ---- special modes ----------------------------------------------------------
let run = null;
function begin(m) { const d = today(); run = { m, d, k: 0, way: m === 'daily' ? route(d, SECTORS.length) : m === 'rush' ? SECTORS.map((_, i) => i) : null }; if (m === 'endless') run.way = [Math.random() * SECTORS.length | 0]; launch(run.way[0], opt(false)); }
const opt = keep => ({ mode: run.m, keep, boss: run.m === 'rush', ...(run.m === 'daily' ? { seed: seedOf(run.d + run.k) } : {}) });
/** pick one of three boons while the jump tunnel is on screen */
function choose() { return new Promise(ok => { const o = offer(game.mod, run.m === 'daily' ? rng(seedOf(run.d + 'b' + run.k)) : Math.random); $('boonL').innerHTML = o.map((b, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd><b>${b.name}</b><span>${b.text}</span></button>`).join(''); const take = i => { if (!o[i]) return; choose.pick = null; const b = o[i]; b.f(game.mod, game); game.mod.took.push(b.id); snd.play('power'); go(null); ok(); }; choose.pick = take; $('boonL').querySelectorAll('button').forEach(b => b.onclick = () => take(+b.dataset.i)); $('boonT').textContent = run.m === 'rush' ? `Повержено: ${run.k} из ${run.way.length}` : run.m === 'daily' ? `Маршрут дня: ${run.k} из ${run.way.length}` : `Прыжков: ${run.k}`; canvas.classList.remove('play'); go('boon'); }); }
async function hop(g) {
  g.loop++; run.k++; if (run.m === 'endless') stat('jump'); if (run.m === 'endless' && g.loop >= 10) award('loop10'); store(); show('hud', false); if (run.m !== 'endless' && run.k >= run.way.length) { runEnd(g); return; }
  let n = run.way[run.k]; if (n === undefined) { do n = Math.random() * SECTORS.length | 0; while (n === g.si); run.way[run.k] = n; }
  const [, e] = await Promise.all([choose(), sector(n).then(() => null, x => x)]); if (game.state !== 'warp') return; if (e) { console.error(e); ui.toast('Не удалось загрузить сектор'); home(); return; } snd.play('warp', { v: .5, r: 1.4 }); await new Promise(r => setTimeout(r, 700)); if (game.state !== 'warp') return; gfx.fx.flash = 1; start(n, opt(true)); 
}
function start(i, { seed, ...o }) { if (seed !== undefined) { game.loop = o.keep ? game.loop : 0; o.waves = game.genWaves.call({ S: SECTORS[i], loop: run.k + 1 }, rng(seed)); } game.start(i, o); }
function record(g) { save.bank += g.got; const m = run?.m; let rec = false; if (m === 'endless') { const x = { s: g.score, n: g.loop, d: today() }; save.runs.push(x); save.runs.sort((a, b) => b.s - a.s); save.runs.length = Math.min(5, save.runs.length); rec = save.runs[0] === x; } if (m === 'daily') { if (save.daily.d !== run.d) save.daily = { d: run.d, best: 0 }; rec = g.score > save.daily.best; save.daily.best = Math.max(save.daily.best, g.score); } store(); return rec; }
function runEnd(g) { const rush = run.m === 'rush'; let rec = record(g); if (rush) { rec = !save.rush || g.time < save.rush; save.rush = rec ? g.time : save.rush; award('rush'); } else award('daily'); store(); ui.clear(); snd.play('power'); $('runT').textContent = rush ? 'Титаны повержены' : 'Маршрут дня пройден'; $('runS').textContent = rec ? 'Новый рекорд' : 'Отличный полёт'; $('runD').innerHTML = [rush ? ['Время', mmss(g.time)] : ['Счёт', fmt(g.score)], ['Кристаллы', g.got], ['Сбито', g.kills], ['Попаданий в нас', g.hits]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); g.got = 0; canvas.classList.remove('play'); go('run'); }

function hangar() {
  $('bank').textContent = fmt(save.bank); $('ships').innerHTML = SHIPS.map(h => { const o = save.ships.includes(h.id), on = save.ship === h.id; return `<button data-s="${h.id}" class="${on ? 'on' : ''}" ${!o && save.bank < h.cost ? 'data-poor' : ''}><b>${h.name}</b><small>${o ? on ? 'Выбран' : h.role : GEM + ' ' + h.cost}</small></button>`; }).join('');
  $('ships').querySelectorAll('button').forEach(b => { const h = SHIPS.find(x => x.id === b.dataset.s); const look = () => { game.setShip(h.id); shipInfo(h); }; b.onpointerenter = e => { if (e.pointerType === 'mouse') look(); }; b.onpointerleave = e => { if (e.pointerType === 'mouse') { const c = SHIPS.find(x => x.id === save.ship); game.setShip(c.id); shipInfo(c); } }; b.onclick = () => { if (!save.ships.includes(h.id)) { if (save.bank < h.cost) { snd.play('no'); look(); shipInfo(h, `Нужно ещё ${fmt(h.cost - save.bank)} кристаллов`); return; } save.bank -= h.cost; save.ships.push(h.id); snd.play('power'); if (save.ships.length === SHIPS.length) award('fleet'); } save.ship = h.id; store(); game.setShip(h.id); game.shA = 1; snd.play('ok'); hangar(); }; }); shipInfo(SHIPS.find(x => x.id === save.ship));
 $('ups').innerHTML = UPGRADES.map(u => { const l = save.up[u.id], m = l >= u.max; return `<div class="up"><strong>${u.name}<span class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</span></strong><small>${m ? u.text[l] : 'Дальше: ' + u.text[l + 1].toLowerCase()}</small><button class="cost" data-u="${u.id}" ${m || save.bank < COST[l] ? 'disabled' : ''} aria-label="Улучшить: ${u.name}">${m ? 'Макс.' : GEM + ' ' + COST[l]}</button></div>`; }).join('');
  $('ups').querySelectorAll('button').forEach(b => b.onclick = () => { const id = b.dataset.u, c = COST[save.up[id]]; if (save.bank < c) return; save.bank -= c; save.up[id]++; if (id === 'wing' && save.up.wing >= 4) award('wing'); store(); snd.play('power', { v: .7 }); game.shA = 1; hangar(); });
  $('paints').innerHTML = PAINTS.map((p, i) => `<button data-i="${i}" class="${save.paint === i ? 'on' : ''}" style="--c:${p.c || '#ff6a2a'}" aria-label="${p.name}">${save.own.includes(i) ? '' : `<span>${p.cost}</span>`}</button>`).join('');
  $('paints').querySelectorAll('button').forEach(b => b.onclick = () => { const i = +b.dataset.i, p = PAINTS[i]; if (!save.own.includes(i)) { if (save.bank < p.cost) { snd.play('no'); return; } save.bank -= p.cost; save.own.push(i); snd.play('ok'); } save.paint = i; store(); game.paint(); game.shA = .6; snd.play('ui'); hangar(); });
  $('hGo').textContent = stack.at(-1) === 'res' ? 'Дальше' : 'В полёт';
}
function shipInfo(h, note) { $('shipI').innerHTML = `<p>${note || h.text}</p><div class="st">${['Огонь', 'Броня', 'Манёвр'].map((n, i) => `<span>${n}<i>${'<u class="on"></u>'.repeat(h.bars[i])}${'<u></u>'.repeat(5 - h.bars[i])}</i></span>`).join('')}</div>`; }
function seg(id, get, set) { const b = [...$(id).children]; const up = () => b.forEach((x, i) => x.classList.toggle('on', get() === i)); b.forEach((x, i) => x.onclick = () => { set(i); store(); up(); snd.play('ui'); }); up(); }
function settings() {
  $('oM').value = save.mus; $('oS').value = save.sfx; const v = () => { save.mus = +$('oM').value; save.sfx = +$('oS').value; snd.vol(save.mus / 100, save.sfx / 100); store(); }; $('oM').oninput = v; $('oS').oninput = v; $('oS').onchange = () => snd.play('laser');
  seg('oD', () => save.dif, i => save.dif = i); seg('oQ', () => save.q, i => { save.q = i; setQ(); }); seg('oA', () => +save.auto, i => save.auto = !!i); seg('oK', () => +(save.shake !== false), i => save.shake = !!i); seg('oV', () => +(save.vib !== false), i => { save.vib = !!i; if (i) ui.buzz(60, .6); });
}
$('mPlay').onclick = () => launch(save.done && save.open >= LAST ? 0 : Math.min(save.open, LAST)); $('mMap').onclick = () => push('map'); $('mHang').onclick = () => push('hang'); $('mSet').onclick = () => push('set'); $('mModes').onclick = () => push('modes'); $('mAw').onclick = () => push('awards'); $('mAtl').onclick = () => push('atlas'); $('runGo').onclick = () => home(); $('runAgain').onclick = () => begin(run.m);
$('pGo').onclick = () => resume(); $('pSet').onclick = () => push('set'); $('pOut').onclick = $('dOut').onclick = () => home(); $('dGo').onclick = () => { if (game.mode !== 'story') { begin(game.mode); return; } launch(game.si, { boss: game.checkBoss || game.bossOn }); };
$('dHang').onclick = () => push('hang'); $('rHang').onclick = () => push('hang'); $('rNext').onclick = () => next(); $('hGo').onclick = () => { const p = stack.at(-1); if (p === 'res') { stack = []; next(); } else if (p === 'dead') { stack = []; $('dGo').click(); } else { stack = []; launch(Math.min(save.open, LAST)); } };
$('eGo').onclick = () => home(); $('btnPause').onclick = () => pause();
$('pPhoto').onclick = () => { go(null); show('photo'); show('hud', false); show('comm', false); game.view = 'photo'; const c = gfx.cam.position.clone().sub(game.ship.position), r = c.length(); game.photo = { r: Math.min(r, 14), a: Math.atan2(c.x, c.z), b: Math.asin(c.y / r), dof: $('phD').value / 100 }; };
$('phD').oninput = e => { if (game.photo) game.photo.dof = e.target.value / 100; };
$('phOut').onclick = () => { show('photo', false); if (game.mode === 'watch') { game.mode = 'story'; home().then(() => push('atlas')); return; } $('phT').textContent = ''; show('hud'); game.view = 'play'; go('pause'); };

let busy = false;
async function sector(i) { // load, upload and switch the sky during the jump
  tracks(i); const t = await assets.sector(i); assets.evict(t); for (const k in t) gfx.r.initTexture(t[k]); game.applySector(i, t);
}
async function tracks(i) { const S = SECTORS[i]; for (const n of [S.track, S.bossTrack]) if (n && !snd.has(n + '.mp3') && !tracks[n]) { tracks[n] = 1; try { await assets.audio(n + '.mp3'); snd.add(n + '.mp3', assets.buf[n + '.mp3']); } catch { tracks[n] = 0; } } }
async function launch(i, o = {}) {
  if (busy) return; busy = true; stack = []; snd.play('ok'); snd.muffle(false); go(null); show('hud', false); show('comm', false); ui.clear(); save.seenAny = 1;
  if (i === 0 && !save.prol && !o.mode && game.si === 0) { save.prol = true; store(); show('skip'); await new Promise(r => game.prologue(PROLOGUE, r)); show('skip', false); }
  const F = gfx.fx; game.state = 'warp'; game.view = 'play'; game.warpT = 0; snd.play('warp', { v: .8 }); const t0 = performance.now(); await new Promise(r => { const s = () => { const k = clamp((performance.now() - t0) / 900); F.warp = k * k; k < 1 ? setTimeout(s, 16) : r(); }; s(); });
  try { if (game.si !== i || !gfx.skyU.tSky.value) await sector(i); await new Promise(r => setTimeout(r, Math.max(0, 1500 - (performance.now() - t0)))); F.flash = 1.1; start(i, o); save.last = i; store(); if (!save.seen) { save.seen = true; store(); tips(); } }
  catch (e) { console.error(e); F.warp = 0; game.menu(); go('title'); ui.toast('Не удалось загрузить сектор. Проверь связь и попробуй ещё раз.'); } busy = false; prefetch(i + 1);
}
async function next() { if (busy) return; stack = []; const i = game.si; launch(Math.min(LAST, i + 1)); }
async function home() { if (busy) return; busy = true; stack = []; paused = false; snd.muffle(false); ui.clear(); show('hud', false); gfx.fx.fade = 1; game.menu(); game.camP.set(6, 2, 9); snd.music('menu'); busy = false; go('title'); const f = () => { gfx.fx.fade = Math.max(0, gfx.fx.fade - .04); if (gfx.fx.fade > 0) setTimeout(f, 16); }; f(); }
function pause() { if (paused || cur || game.mode === 'watch' && game.view === 'photo' || !['play', 'out'].includes(game.state)) return; paused = true; snd.muffle(true); go('pause'); canvas.classList.remove('play'); }
function resume() { paused = false; snd.muffle(false); go(null); game.view = 'play'; canvas.classList.add('play'); }
let pf = null; async function prefetch(i) { if (i > LAST || pf) return; pf = 1; try { tracks(i); await assets.sector(i); } catch { } pf = null; }
function tips() { const T = coarse ? ['Веди пальцем: корабль повторит движение. Огонь открывается сам.', 'Кнопка справа внизу: нова. Рядом ракеты и бочка, она отражает выстрелы.', 'Часы: Фокус. Время замедляется, а ты нет.'] : ['Веди корабль мышью или WASD. Огонь открывается сам, цель захватывается автоматически.', 'Shift: бочка, отражает выстрелы. E или правая кнопка: ракеты. Пробел: нова.', 'C: Фокус. Время замедляется, а ты нет.']; T.forEach((s, i) => setTimeout(() => { if (game.state === 'play') { $('tip').textContent = s; show('tip'); setTimeout(() => show('tip', false), 6200); } }, 14500 + i * 7000)); }

// ---- hud -------------------------------------------------------------------
const LE = [...$('lira').querySelectorAll('.eye')], LM = [...$('lira').querySelectorAll('.mo rect')], LF = { bl: 0, nx: 2, lx: 0, ly: 0, tx: 0, ty: 0, lt: 0, m: 'calm' };
/** eyes blink, wander and change with the mood of the line; the mouth is a voice wave */
function face(dt, talk) {
  const t = performance.now() / 1000, F = LF; F.nx -= dt; if (F.nx < 0) { F.bl = .16; F.nx = 1.4 + Math.random() * 3.4; } F.bl = Math.max(0, F.bl - dt); F.lt -= dt; if (F.lt < 0) { F.lt = .7 + Math.random() * 2; F.tx = (Math.random() - .5) * 4; F.ty = (Math.random() - .5) * 3; } F.lx += (F.tx - F.lx) * Math.min(1, dt * 12); F.ly += (F.ty - F.ly) * Math.min(1, dt * 12);
  const bl = F.bl > 0 ? Math.abs(F.bl / .08 - 1) : 1, hot = game.p?.hp < game.p?.hpMax * .32, m = hot ? 'fear' : F.m; LE.forEach((e, i) => { const h = (m === 'joy' ? 5 : m === 'fear' ? 11 : m === 'alert' ? 6.5 : 9) * bl + .6, w = m === 'fear' ? 6 : 5.4, x = 46.4 + i * 13.2 + F.lx, y = 44.5 + F.ly; e.setAttribute('d', m === 'joy' && bl > .5 ? `M${x - 3.6} ${y + 2}q3.6 -7 7.2 0` : `M${x} ${y - h / 2}V${y + h / 2}`); e.setAttribute('stroke-width', m === 'joy' && bl > .5 ? 2.8 : w); e.setAttribute('transform', m === 'alert' ? `rotate(${i ? 20 : -20} ${x} ${y})` : ''); });
  LM.forEach((b, i) => { const h = talk ? 1.2 + 6.5 * Math.abs(Math.sin(t * 11 * (1 + i * .17) + i * 1.9)) * (1 - Math.abs(i - 3) * .2) : 1.3; b.setAttribute('height', h); b.setAttribute('y', 58 - h / 2); });
}
const mood = s => /[Бб]ерегись|темне|Осторож|Внимание|глаза|ждал|дрожит|погасли|Щит|чувствую/.test(s) ? 'alert' : /!|Смотри|красив|Чисто|Дыши|Вперёд|дышит|улыба/.test(s) ? 'joy' : 'calm';
let sayT = 0, sayQ = [], typed = null; const last = {}; const set = (k, v, f) => { if (last[k] !== v) { last[k] = v; f(v); } };
const ui = {
  hud(v) { show('hud', v); canvas.classList.toggle('play', v); document.documentElement.style.setProperty('--acc', game.S.accent); },
  clear() { sayQ = []; sayT = 0; typed = null; show('comm', false); show('card', false); show('warn', false); show('tip', false); show('boss', false); show('prog'); this.bars(false); },
  say(s) { sayQ.push(s); if (sayQ.length > 2) sayQ.shift(); },
  stat, award,
  buzz(ms, k = 1) { if (save.vib === false) return; try { navigator.vibrate?.(ms); const a = navigator.getGamepads?.()[0]?.vibrationActuator; a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * .6 })?.catch?.(() => { }); } catch { } },
  cap(s) { const e = $('cap'); show(e, false); if (!s) return; e.textContent = s; void e.offsetWidth; show(e); },
  bars(v, title, sub) { const e = $('bars'); e.classList.toggle('on', !!v); $('hud').classList.toggle('dim', !!v); const h = $('foeT'); show(h, false); if (v && title) { h.querySelector('small').textContent = sub; h.querySelector('b').textContent = title; void h.offsetWidth; show(h); } },
  toast(s) { const t = $('toast'); t.textContent = s; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); },
  card(S) { const c = $('card'); c.querySelector('small').textContent = S.sub; c.querySelector('h2').textContent = S.name; c.querySelector('p').textContent = S.blurb; show(c, false); void c.offsetWidth; show(c); clearTimeout(c.t); c.t = setTimeout(() => show(c, false), 4600); },
  warn() { show('warn'); setTimeout(() => show('warn', false), 2800); },
  boss(b, first) { show('boss', !!b); show('prog', !b); if (!b) return; if (first) $('boss').querySelector('strong').textContent = b.name; const k = Math.max(0, b.hp / b.max); $('boss').querySelector('b').style.transform = $('boss').querySelector('u').style.transform = `scaleX(${k})`; },
  tick(g) {
    const p = g.p; this.foc(g); set('sh', (p.sh / p.shMax).toFixed(2), v => $('bSh').style.transform = `scaleX(${v})`); set('hp', (p.hp / p.hpMax).toFixed(2), v => { $('bHp').style.transform = `scaleX(${v})`; $('bHp').closest('.bar').classList.toggle('low', v < .31); });
    set('sc', g.score, v => $('score').textContent = fmt(v)); set('co', Math.floor(g.combo), v => $('combo').textContent = v > 1 ? '×' + v : ''); set('ge', g.got, v => $('gems').textContent = v); set('pr', clamp(g.lt / (g.endless ? 68 : g.S.end)).toFixed(3), v => { $('prog').children[0].style.transform = `scaleX(${v})`; $('prog').children[1].style.left = v * 100 + '%'; });
    const cd = [1.25, 1.25, 1, 1, .78][save.up.engine] * g.def.roll; for (const [id, k] of [['aRoll', clamp(1 - p.rollCd / cd)], ['aMis', p.mAmmo], ['aNova', p.nova]]) set(id, k.toFixed(2), v => { $(id).style.setProperty('--k', v); $(id).classList.toggle('ok', v >= 1); });
  },
  foc(g) { set('foc', g.p.foc.toFixed(2) + g.foc, () => { const e = $('aFoc'); e.style.setProperty('--k', g.p.foc); e.classList.toggle('ok', g.p.foc >= .22); e.classList.toggle('hot', g.foc); }); },
  lira(dt) { if (sayT <= 0 && sayQ.length) { typed = { s: sayQ.shift(), n: 0 }; LF.m = mood(typed.s); sayT = 2.4 + typed.s.length * .052; show('comm'); $('comm').querySelector('p').textContent = ''; } if (sayT > 0) { sayT -= dt; if (typed && typed.n < typed.s.length) { const o = typed.n | 0; typed.n += dt * 46; if ((typed.n | 0) !== o) { $('comm').querySelector('p').textContent = typed.s.slice(0, typed.n | 0); if ((typed.n | 0) % 3 === 0) snd.play('blip', { v: .5, r: .8 + Math.random() * .5 }); } } const talk = typed && typed.n < typed.s.length; if (sayT > 0) face(dt, talk); if (sayT <= 0) show('comm', false); } },
  dead(g) {
    this.clear(); show('hud', false); canvas.classList.remove('play'); const m = g.mode; let t = g.bossOn ? 'Бой начнётся прямо с босса' : 'Лира успела спасти капсулу'; if (m === 'story') { save.bank += g.got; store(); } else { const rec = record(g); t = (m === 'rush' ? `Титанов повержено: ${run.k} из ${run.way.length}` : `Счёт ${fmt(g.score)}${rec ? ', новый рекорд' : ''}, прыжков: ${g.loop}`); }
    $('dT').textContent = `${t}. Собрано кристаллов: ${g.got}.`; g.got = 0; go('dead');
  },
  passed(g) {
    show('comm', false); if (g.endless) { hop(g); return; }
    show('hud', false); canvas.classList.remove('play'); this.result(g); go('res'); prefetch(g.si + 1);
  },
  result(g) {
    const k = g.got / Math.max(1, g.total + 34), h = g.hits, r = h <= 2 && k > .72 ? 'S' : h <= 6 && k > .5 ? 'A' : h <= 12 ? 'B' : 'C', bonus = { S: 80, A: 50, B: 30, C: 15 }[r]; const i = g.si; const rec = g.score > (save.best[i] || 0); save.best[i] = Math.max(save.best[i] || 0, g.score); if (!save.rank[i] || 'SABC'.indexOf(r) < 'SABC'.indexOf(save.rank[i])) save.rank[i] = r; save.bank += g.got + bonus; save.open = Math.max(save.open, Math.min(LAST, i + 1)); stat('sector'); if (g.S.final) { save.done = true; award('end'); } store(); if (!g.wasBoss) { award('first'); if (!h) award('clean'); if (r === 'S') award('rankS'); } if (SECTORS.every((_, q) => save.rank[q] === 'S')) award('allS');
    $('rSub').textContent = rec ? 'Сектор пройден, новый рекорд' : 'Сектор пройден'; $('rName').textContent = g.S.name; $('rank').textContent = r; $('stats').innerHTML = [['Счёт', fmt(g.score)], ['Кристаллы', `${g.got} + ${bonus}`], ['Сбито', g.kills], ['Попаданий в нас', h]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join(''); snd.play('power');
  },
  ending(g) { this.clear(); show('hud', false); canvas.classList.remove('play'); this.result(g); $('eT').innerHTML = ENDING.map(s => `<p>${s}</p>`).join(''); $('eS').innerHTML = $('stats').innerHTML; (async () => { busy = true; gfx.fx.fadeCol.set('#fff6e8'); gfx.fx.fade = 1; await sector(1); game.menu(); gfx.fx.fade = 1; game.camP.set(8, 3, 12); busy = false; go('end'); const f = () => { gfx.fx.fade = Math.max(0, gfx.fx.fade - .008); if (gfx.fx.fade > 0) setTimeout(f, 16); else gfx.fx.fadeCol.set('#000'); }; f(); })(); }
};

// ---- input -----------------------------------------------------------------
const keys = new Set(), MAP = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => {
  snd.unlock(); if (game?.pro) { game.pro(); return; } if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('photo').hidden) $('phOut').click(); else if (cur === 'pause') resume(); else if (['set', 'map', 'hang', 'modes', 'awards', 'atlas'].includes(cur)) back(); else pause(); return; }
  if (cur === 'boon' && /^(Digit|Numpad)[123]$/.test(e.code)) { choose.pick?.(+e.code.at(-1) - 1); return; }
  if (cur || !game || paused) return; if (MAP[e.code] || e.code === 'Space') e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space') game.nova(); if (e.code === 'KeyE' || e.code === 'KeyF') game.missiles(); if (e.code === 'KeyC' || e.code === 'KeyR') game.focus(); if (e.code.startsWith('Shift') || e.code === 'KeyQ') game.roll();
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); if (booted) pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); snd.pause(true); } else snd.pause(false); });
const ptr = new Map(); let pinch = 0;
const mm = e => { const I = game.input; I.mx = clamp(e.clientX / innerWidth * 2 - 1, -1, 1) * 1.15; I.my = clamp(1 - e.clientY / innerHeight * 2, -1, 1) * 1.15; I.mouse = true; I.touch = false; };
canvas.addEventListener('pointerdown', e => { snd.unlock(); if (!game) return; if (game.pro) { game.pro(); return; } window.focus(); canvas.setPointerCapture?.(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (e.pointerType === 'mouse') { mm(e); if (e.button === 0) game.input.fire = true; if (e.button === 2) game.missiles(); if (e.button === 1) { e.preventDefault(); game.focus(); } } else { game.input.touch = true; game.input.fire = true; } });
canvas.addEventListener('pointermove', e => { if (!game) return; const o = ptr.get(e.pointerId); if (game.view === 'photo') { if (!o) return; const P = game.photo; if (ptr.size > 1) { ptr.set(e.pointerId, [e.clientX, e.clientY]); const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) P.r = clamp(P.r * pinch / d, P.min || 4.5, P.max || 40); pinch = d; return; } P.auto = 0; P.a -= (e.clientX - o[0]) * .006; P.b = clamp(P.b + (e.clientY - o[1]) * .005, -1.35, 1.35); ptr.set(e.pointerId, [e.clientX, e.clientY]); return; } if (e.pointerType === 'mouse') { mm(e); return; } if (!o) return; const k = 1 / Math.min(innerWidth, innerHeight * 1.2); game.input.dx += (e.clientX - o[0]) * k; game.input.dy -= (e.clientY - o[1]) * k * .8; ptr.set(e.pointerId, [e.clientX, e.clientY]); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { ptr.delete(e.pointerId); pinch = 0; if (game && !ptr.size) game.input.fire = false; });
addEventListener('wheel', e => { if (game?.view === 'photo') game.photo.r = clamp(game.photo.r * (1 + Math.sign(e.deltaY) * .08), game.photo.min || 4.5, game.photo.max || 40); }, { passive: true }); canvas.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('pointerdown', () => snd.unlock(), true); document.addEventListener('gesturestart', e => e.preventDefault());
for (const [id, f] of [['aRoll', 'roll'], ['aMis', 'missiles'], ['aNova', 'nova'], ['aFoc', 'focus']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); if (!paused) game[f](); });
function pad() { const g = navigator.getGamepads?.()[0]; if (!g) return null; const dz = v => Math.abs(v) < .16 ? 0 : v, b = i => g.buttons[i]?.pressed; const P = pad.p || {}; const n = { r: b(1) || b(5), m: b(2) || b(4), n: b(3), s: b(9), f: b(6) || b(7) }; if (game.pro && (b(0) || n.s) && !P.a) { game.pro(); } n.a = b(0) || n.s; if (n.r && !P.r) game.roll(); if (n.m && !P.m) game.missiles(); if (n.n && !P.n) game.nova(); if (n.f && !P.f) game.focus(); if (n.s && !P.s) paused ? resume() : pause(); pad.p = n; return [dz(g.axes[0] || 0), -dz(g.axes[1] || 0)]; }

// ---- loop ------------------------------------------------------------------
function setQ() { const q = quality(); gfx.setQuality(q); size(); } function size() { const q = quality(), d = Math.min(devicePixelRatio || 1, [1, 1.5, 2][q]); gfx.scale = save.q ? 1 : gfx.auto || 1; gfx.resize(innerWidth, innerHeight, d); }
let t0 = 0, acc = 0, frames = 0, warm = 0;
function frame(t) {
  requestAnimationFrame(frame); if (window.iskra.hold) return; const raw = Math.min(.1, (t - t0) / 1000 || .016); t0 = t; const I = game.input; let x = 0, y = 0; for (const k of keys) if (MAP[k]) { x += MAP[k][0]; y += MAP[k][1]; } const g = cur ? null : pad(); if (g) { x += g[0]; y += g[1]; } I.kx = clamp(x, -1, 1); I.ky = clamp(y, -1, 1);
  if (game.photo?.auto && game.view === 'photo') game.photo.a += raw * .16; if (paused) { game.camera(raw, 0); game.drawShip(0); game.fx.flush(); gfx.render(0); } else { game.update(raw); ui.lira(raw); gfx.render(raw); }
  if (!save.q && !document.hidden) { acc += raw; frames++; if (acc > 1.2) { const ms = acc / frames * 1000; acc = frames = 0; if (++warm > 2) { const s = gfx.auto || 1; let n = s; if (ms > 21) n = Math.max(.5, s * (ms > 32 ? .78 : .9)); else if (ms < 14 && s < 1) n = Math.min(1, s * 1.06); if (Math.abs(n - s) > .03) { gfx.auto = n; size(); } } } }
}
async function boot() {
  const q = quality(); gfx = new Gfx(canvas, q); assets = new Assets({ maxTex: Math.min(gfx.r.capabilities.maxTextureSize, q ? 4096 : 2048), aniso: Math.min(8, gfx.r.capabilities.getMaxAnisotropy()), sectors: SECTORS });
  const M = ['player', 'swift', 'bastion', 'phantom', 'wing', 'wasp', 'turret', 'drone', 'fighter', 'gunship', 'manta', 'lancer', 'sentinel', 'gyro', 'dread', 'gate', 'station', 'pad', 'helios'], core = []; for (const m of M) for (const k of 'cnm') core.push([`${m}_${k}`, { srgb: k === 'c', wrap: false }]); for (let i = 0; i < 4; i++) for (const k of 'cn') core.push([`rock${i}_${k}`, { srgb: k === 'c' }]); core.push(['boom', { srgb: false, wrap: false }], ['puff', { srgb: false, wrap: false }]);
  const home0 = SECTORS[save.last] ? save.last : 0, s0 = assets.need(home0), au = ['menu.mp3', 'battle.mp3', 'boss.mp3', 'sfx.mp3']; const pk = assets.pack(SECTORS[home0]); assets.total = [...core.map(c => c[0]), ...s0].reduce((a, n) => a + SIZES[n + '.webp'], 0) + (pk ? SIZES[pk + '.json'] : 0) + [...au, 'models.json', 'audio.json'].reduce((a, n) => a + SIZES[n], 0); assets.onprog = k => { if (!booted) $('loadB').style.width = k * 100 + '%'; };
  const [tex, , meta] = await Promise.all([assets.sector(home0), assets.models(), assets.json('audio.json'), ...core.map(c => assets.image(...c)), ...au.map(a => assets.audio(a))]);
  $('loadT').textContent = 'Зажигаем звёзды'; await new Promise(r => setTimeout(r, 30)); snd.init(assets.buf, meta); fx = new Fx(gfx, assets, q); game = new Game(gfx, fx, assets, snd, ui, save); size(); game.applySector(home0, tex); game.menu(); game.camP.set(16, 7, 18);
  // compile every shader before the first frame: one of each enemy, gate and warp
  for (const t of ['drone', 'fighter', 'gunship', 'mine', 'manta', 'lancer', 'jelly', 'wasp', 'turret']) game.drop(game.take(t) && { m: game.pool[t]?.pop() || game.take(t), type: t }); game.gate.visible = true; gfx.fx.warp = .5; gfx.fx.fade = 1; fx.setClouds(SECTORS.find(s => s.id === 'nebula').clouds); game.update(.016); gfx.render(.016); fx.setClouds(SECTORS[home0].clouds); game.gate.visible = false; gfx.fx.warp = 0; for (const c of gfx.scene.children) if (c.isMesh && !c.isInstancedMesh && c.material?.userData?.u && c !== game.ship && c !== game.station) c.visible = false; for (const k in game.pool) for (const m of game.pool[k]) m.visible = false; if (home0) tracks(home0);
  booted = true; snd.music('menu'); go('title'); window.iskra = { ui, begin, AWARDS, award, game, gfx, fx, launch, save, sector, go, assets }; requestAnimationFrame(t => { t0 = t; frame(t); }); const f = () => { gfx.fx.fade = Math.max(0, gfx.fx.fade - .025); if (gfx.fx.fade > 0) setTimeout(f, 16); }; f(); addEventListener('resize', size); prefetch(save.open >= LAST ? 0 : save.open + (save.open === home0 ? 1 : 0));
}
boot().catch(e => { console.error(e); $('loadT').textContent = /webgl/i.test(e.message) ? 'Для игры нужен WebGL 2. Обнови браузер или включи аппаратное ускорение.' : 'Не удалось загрузить игру. Проверь связь и обнови страницу.'; });
