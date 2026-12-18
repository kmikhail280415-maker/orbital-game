import * as THREE from './vendor/three.module.min.js';
import { CS, GW, GH, MAP, MAPS, MAP_IDS, setMap, HEIGHTS, moveCircle, rayWorld, SITES, SITE_CENTER, toCell, siteOf, blockH, cellAt, analyzeMap, registerMap, unregisterMap, mapHash } from './map.js';
import { WEAPONS, ARMOR_PRICE, GEAR, BUY_LIST, BUY_GROUPS, NADE_TYPES, NADE_KEY, KNIVES, SKINS, MODEL_OF, SKINNABLE, STICKERS, CASES } from './weapons.js';
import * as MDL from './models.js';
import { Game, hitscan, RADIUS, eyeH, dirOf, TEAM_NAMES, ROUND_TIME, BUY_TIME, SNAP_KEYS, stepNade, SMOKE_TIME, MODES, GG_LADDER, FIRE_TIME, FIRE_R, HEAD_Y } from './sim.js';
import { HostNet, ClientNet, randomCode, probeRooms } from './net.js';
import * as SND from './audio.js';
import * as PROG from './progress.js';

const $ = id => document.getElementById(id);
const QS = new URLSearchParams(location.search);
const DEBUG = QS.has('debug');
const TOUCH = QS.has('touch') || (matchMedia('(pointer: coarse)').matches && 'ontouchstart' in window);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('rubezh-' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('rubezh-' + k, JSON.stringify(v)); } catch (e) {} } };

// ---------------- Состояние ----------------
let role = null;          // 'solo' | 'host' | 'client'
let game = null, net = null, myId = 'me';
const S = { ph: 'lobby', tm: 0, rd: 0, sc: [0, 0], cap: [0, 0], win: -1, players: new Map(), fill: true, diff: 'normal', mode: 'bomb', bomb: null };
const MD = () => MODES[S.mode] || MODES.bomb;
const L = { insp: 0, use: false, nt: 'he', prevGun: 'primary', swing: 0, throwT: 0, shake: 0, x: 0, z: 0, y: 0, vy: 0, vx: 0, vz: 0, yaw: 0, pitch: 0, cr: false, crH: 0, ammo: { pistol: [12, 48], primary: [0, 0] }, prim: null, sec: 'pistol', fire: 0, reload: 0, recP: 0, recY: 0, spr: 0, scoped: false, sp: -1, sp2: -1, stepT: 0, lastSend: 0, cur: 'pistol', prevCur: 'primary', spec: null, deathInfo: '' };
const keys = {}; let mouseDown = false, locked = false, paused = false, inGame = false;
const settings = { sens: store.get('sens', 1), vol: store.get('vol', .6), fov: store.get('fov', 80), blood: store.get('blood', true) };
const HITC = () => settings.blood ? 0xb01818 : 0xe8d9a8;

// ---------------- Рендер ----------------
const renderer = new THREE.WebGLRenderer({ antialias: !TOUCH, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, TOUCH ? 1.25 : 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('view').appendChild(renderer.domElement);
const scene = new THREE.Scene();
// Отражения для металла оружия (простое «небо» вокруг)
function makeEnv(r) {
  const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene();
  es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 p;void main(){vec3 n=normalize(p);float h=n.y;vec3 c=mix(vec3(.28,.24,.2),vec3(1.,.96,.88),smoothstep(-.25,.5,h));c+=vec3(1.2)*smoothstep(.93,.99,dot(n,normalize(vec3(.5,.7,.3))));gl_FragColor=vec4(c,1.);}' })));
  const t = pm.fromScene(es, .03).texture; pm.dispose(); return t;
}
scene.environment = makeEnv(renderer);
scene.fog = new THREE.Fog(0xf4d3ac, 50, 150);
const camera = new THREE.PerspectiveCamera(settings.fov, 1, .03, 400);
scene.add(camera);
function resize() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// Небо
{
  const g = new THREE.SphereGeometry(300, 24, 12);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color(.18, .46, .75) }, hor: { value: new THREE.Color(1., .83, .62) } },
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 top, hor;
      varying vec3 p;
      void main(){
        vec3 d=normalize(p);
        vec3 skyColor=mix(hor,top,smoothstep(-.06,.55,d.y));
        float light=max(dot(d,normalize(vec3(.43,1.,.257))),0.);
        vec3 glow=vec3(1.,.77,.43)*(pow(light,20.)*.43+pow(light,350.)*.62);
        gl_FragColor=vec4(skyColor+glow+smoothstep(.9995,.9998,light),1.);
      }` });
  const sky = new THREE.Mesh(g, m); sky.renderOrder = -1; scene.add(sky); camera.userData.sky = sky;
}
const hemi = new THREE.HemisphereLight(0xb5daff, 0xad8463, 1.18); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe2b8, 2.65);
sun.position.set(GW * CS / 2 + 30, 70, GH * CS / 2 + 18); sun.target.position.set(GW * CS / 2, 0, GH * CS / 2);
sun.castShadow = true; sun.shadow.mapSize.set(TOUCH ? 1024 : 2048, TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 180 });
sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);

// Процедурные текстуры
function tex(w, h, draw, rep = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.repeat.set(rep, rep); return t;
}
const noiseFill = (g, w, h, base, amt, n = 4000) => { g.fillStyle = base; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const v = (Math.random() - .5) * amt; g.fillStyle = `rgba(${v > 0 ? '255,255,255' : '0,0,0'},${Math.abs(v)})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
// Оформление карт
const THEMES = {
  desert: { wall: '#d9b98a', band: 'rgba(120,80,40,.18)', floor: '#b8a07c', grout: 'rgba(70,50,30,.35)', metal: '#4f7466', wood: '#a8743c',
    sky: [[.18, .46, .75], [1., .83, .62]], fog: 0xf4d3ac, hemi: [0xb5daff, 0xad8463, 1.18], sun: [0xffe2b8, 2.65], deco: 'palm', at: [[8, 3.5], [31.5, 3.5], [8.5, 37], [30, 35]] },
  port: { style: 'metal', wall: '#5b7a93', band: 'rgba(40,60,80,.2)', floor: '#6c7073', grout: 'rgba(255,210,60,.0)', metal: '#e6e6e6', wood: '#a07a4c',
    boxes: [0xb8402e, 0x2f6aa8, 0x3f8a4a, 0xd08a2a, 0x7a7f86, 0x8a3a6a],
    sky: [[.36, .58, .85], [.85, .9, .95]], fog: 0xc6d2dc, hemi: [0xd8e8ff, 0x7c8690, 1.15], sun: [0xfff6ea, 2.3], deco: 'crane', at: [[1, 20], [38, 12]] },
  winter: { style: 'logs', wall: '#7a5636', band: 'rgba(80,100,130,.16)', floor: '#e9eef4', grout: 'rgba(120,140,170,.25)', metal: '#5f7184', wood: '#8a6a4a',
    sky: [[.56, .66, .8], [.93, .95, .98]], fog: 0xe4eaf1, hemi: [0xeef4ff, 0x9aa6b6, 1.05], sun: [0xf2f5ff, 1.7], deco: 'pine', at: [[9, 7.5], [15, 8], [21, 7.5], [9, 32.5], [15, 32], [21, 32.5], [6, 1], [33, 1]] },
  range: { wall: '#a3a6a2', band: 'rgba(200,60,40,.5)', floor: '#9b968c', grout: 'rgba(60,60,60,.25)', metal: '#5b6b5a', wood: '#a8743c',
    sky: [[.42, .6, .85], [.9, .9, .88]], fog: 0xd8d8d0, hemi: [0xdfe8f2, 0x8a8478, 1.1], sun: [0xfff4e2, 2.3], deco: 'none', at: [] },
  metro: { style: 'tile', wall: '#e4ddcc', band: '#2f6db0', floor: '#5c5d60', grout: 'rgba(20,20,20,.35)', metal: '#3a5f9a', wood: '#8a7458',
    boxes: [0x2f63a8, 0x2a5a96, 0x3570b8], sky: [[.1, .11, .14], [.3, .3, .33]], fog: 0x34363b, hemi: [0xe6ecff, 0x4c4a48, 1.25], sun: [0xfff2dc, 1.5], deco: 'none', at: [] },
  village: { style: 'stone', wall: '#b3a68e', band: 'rgba(60,50,35,.2)', floor: '#6f8b47', grout: 'rgba(70,90,40,.18)', metal: '#7a6a52', wood: '#c9a24a',
    sky: [[.38, .6, .9], [.88, .92, .85]], fog: 0xcad6c0, hemi: [0xdfeeff, 0x6a7a44, 1.1], sun: [0xfff3d6, 2.4], deco: 'tree', at: [[-1.5, 6], [-1.5, 16], [-1.5, 28], [41, 9], [41, 21], [41, 33], [8, -1.5], [30, -1.5], [12, 41], [27, 41]] },
  tower: { style: 'glass', wall: '#d6d9dc', band: '#3d6f9e', floor: '#565d68', grout: 'rgba(0,0,0,.18)', metal: '#2c3036', wood: '#b48a5a',
    boxes: [0x2c3036, 0x3a3f46], sky: [[.25, .5, .9], [.8, .88, .98]], fog: 0xb9cde3, hemi: [0xe8f0ff, 0x707a88, 1.15], sun: [0xffffff, 2.2], deco: 'none', at: [] },
  factory: { style: 'brick', wall: '#9a4a34', band: 'rgba(225,175,30,1)', floor: '#77726b', grout: 'rgba(30,28,25,.35)', metal: '#8a5c38', wood: '#9a7448',
    sky: [[.47, .52, .58], [.8, .75, .68]], fog: 0xaaa398, hemi: [0xd6dae0, 0x6a6258, 1.0], sun: [0xffe6c4, 2.1], deco: 'chimney', at: [[5, 2], [35, 2], [38, 26]] },
};
function makeTextures(th) {
  const plaster = tex(256, 512, (g, w, h) => {
    noiseFill(g, w, h, th.wall, .21, 14000);
    const shading=g.createLinearGradient(0,0,0,h);
    shading.addColorStop(0,'#291b152e');shading.addColorStop(.04,'#ffddab36');
    shading.addColorStop(.44,'#00000000');shading.addColorStop(.9,'#25140732');shading.addColorStop(1,'#21182991');
    g.fillStyle=shading;g.fillRect(0,0,w,h);
    if (th.style === 'brick') {
      g.fillStyle = 'rgba(60,40,30,.55)';
      for (let y = 0; y < h; y += 32) { g.fillRect(0, y, w, 4); for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) g.fillRect(x, y, 4, 32); }
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,200,170'},.1)`; g.fillRect(Math.floor(Math.random() * 4) * 64 + 4, Math.floor(Math.random() * 16) * 32 + 4, 60, 28); }
      g.fillStyle = th.band; g.fillRect(0, h - 70, w, 70);
      for (let x = -70; x < w; x += 46) { g.fillStyle = 'rgba(25,25,25,.7)'; g.beginPath(); g.moveTo(x, h); g.lineTo(x + 23, h); g.lineTo(x + 70 + 23, h - 70); g.lineTo(x + 70, h - 70); g.fill(); }
      return;
    }
    if (th.style === 'metal') {
      for (let x = 0; x < w; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(.5, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(x, 0, 16, h); }
      g.fillStyle = 'rgba(120,70,30,.25)'; for (let i = 0; i < 14; i++) g.fillRect(Math.random() * w, h - 60 - Math.random() * 120, 3 + Math.random() * 6, 40 + Math.random() * 120);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, w, 8); g.fillRect(0, h - 40, w, 40);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(0, 150, w, 10);
      return;
    }
    if (th.style === 'tile') {
      g.strokeStyle = 'rgba(120,110,95,.45)'; g.lineWidth = 2;
      for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 32) g.strokeRect(x + ((y / 16) % 2 ? 16 : 0), y, 32, 16);
      g.fillStyle = th.band; g.fillRect(0, h * .42, w, 34); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, h * .42 + 34, w, 4);
      g.fillStyle = 'rgba(40,40,40,.55)'; g.fillRect(0, h - 50, w, 50);
      return;
    }
    if (th.style === 'stone') {
      for (let y = 0; y < h; y += 40) for (let x = -((y / 40) % 2) * 30; x < w; x += 60) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${.05 + Math.random() * .1})`; g.fillRect(x + 3, y + 3, 54, 34); g.strokeStyle = 'rgba(60,50,40,.45)'; g.lineWidth = 3; g.strokeRect(x + 2, y + 2, 56, 36); }
      g.fillStyle = 'rgba(70,60,45,.4)'; g.fillRect(0, 0, w, 12);
      g.fillStyle = 'rgba(80,110,50,.35)'; for (let i = 0; i < 30; i++) g.fillRect(Math.random() * w, h - 20 - Math.random() * 30, 4 + Math.random() * 8, 30);
      return;
    }
    if (th.style === 'glass') {
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(60,70,80,.35)'; g.fillRect(x, 0, 6, h); }
      for (let x = 0; x < w; x += 64) { const gr = g.createLinearGradient(0, 120, 0, 330); gr.addColorStop(0, '#9cc4e8'); gr.addColorStop(1, '#4e7ea8'); g.fillStyle = gr; g.fillRect(x + 10, 120, 48, 210); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 14, 124); g.lineTo(x + 34, 124); g.lineTo(x + 14, 180); g.fill(); }
      g.fillStyle = th.band; g.fillRect(0, h - 40, w, 40);
      return;
    }
    if (th.style === 'logs') {
      for (let y = 0; y < h; y += 42) { const gr = g.createLinearGradient(0, y, 0, y + 42); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(.25, 'rgba(255,255,255,.12)'); gr.addColorStop(.7, 'rgba(0,0,0,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = gr; g.fillRect(0, y, w, 42); }
      g.strokeStyle = 'rgba(40,25,10,.25)'; g.lineWidth = 1; for (let i = 0; i < 40; i++) { const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (Math.random() - .5) * 6); g.stroke(); }
      g.fillStyle = 'rgba(245,248,252,.95)'; g.fillRect(0, 0, w, 14); for (let x = 0; x < w; x += 9) g.fillRect(x, 14, 6, 4 + Math.random() * 14);
      g.fillStyle = 'rgba(240,245,250,.85)'; g.fillRect(0, h - 30, w, 30);
      return;
    }
    g.fillStyle = th.band; g.fillRect(0, h - 70, w, 70);
    g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, h - 72, w, 3);
    g.fillStyle='#50332066';g.fillRect(0,0,w,18);
    g.fillStyle='#f7dfb999';g.fillRect(0,18,w,4);
    for(let y=28;y<435;y+=42){
      g.fillStyle='#50332322';g.fillRect(0,y,w,1);
      for(let j=0;j<2;j++)g.fillRect(j*128+(y%84<42?24:88),y,1,42);
    }
    g.fillStyle='#37252244';g.fillRect(0,h-7,w,7);
  });
  const stone = tex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, th.floor, .14, 6000);
    for(let row=0;row<4;row++)for(let col=-1;col<4;col++){
      const x=col*64+(row%2)*32,y=row*64;
      g.fillStyle='rgba(38,20,16,'+Math.random()*.12+')';g.fillRect(x,y,64,64);
      g.fillStyle='#ffffff49';g.fillRect(x+2,y+2,60,2);
    }
    g.strokeStyle = th.grout; g.lineWidth = 2;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.strokeRect(x * 64 + (y % 2) * 32, y * 64, 64, 64); }
  }, GW);
  const wood = tex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, th.wood, .12, 3000);
    g.strokeStyle = 'rgba(60,35,10,.5)'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.lineWidth = 9; g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(60,35,10,.25)'; for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(0, i * 22); g.lineTo(w, i * 22 + 6); g.stroke(); }
  });
  const metal = tex(256, 256, (g, w, h) => {
    noiseFill(g, w, h, th.metal, .1, 3000);
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 8; x < w; x += 24) g.fillRect(x, 0, 8, h);
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
  });
  return { plaster, stone, wood, metal };
}
const MAT = { '#': new THREE.MeshLambertMaterial(), 'H': new THREE.MeshLambertMaterial(), 'c': new THREE.MeshLambertMaterial() };
const floorM = new THREE.MeshLambertMaterial();
// Карта (пересобирается при смене карты)
const mapGroup = new THREE.Group(); scene.add(mapGroup);
let builtMap = null, curTex = null;
const decoM = {
  trunk: new THREE.MeshLambertMaterial({ color: 0x8a6a44 }), leaf: new THREE.MeshLambertMaterial({ color: 0x5f8f3a }),
  pine: new THREE.MeshLambertMaterial({ color: 0x3d6b4f }), snow: new THREE.MeshLambertMaterial({ color: 0xf4f7fb }),
  steel: new THREE.MeshLambertMaterial({ color: 0xd8a02a }), brick: new THREE.MeshLambertMaterial({ color: 0x8a4b38 }), dark: new THREE.MeshLambertMaterial({ color: 0x3a3632 }),
};
function addDeco(th) {
  const add = (geo, mat, x, y, z, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.rotation.z = rz; m.castShadow = true; mapGroup.add(m); return m; };
  for (const [cx, cz] of th.at) {
    const x = cx * CS, z = cz * CS;
    if (th.deco === 'palm') {
      add(new THREE.CylinderGeometry(.18, .28, 6, 7), decoM.trunk, x, 3, z);
      for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(3, .08, .7), decoM.leaf, x + Math.cos(i) * 1.2, 6, z + Math.sin(i) * 1.2, -i, .35);
    } else if (th.deco === 'pine') {
      add(new THREE.CylinderGeometry(.2, .3, 3, 6), decoM.trunk, x, 5.5, z);
      for (let i = 0; i < 3; i++) { add(new THREE.ConeGeometry(2.2 - i * .55, 2.4, 8), decoM.pine, x, 6.2 + i * 1.3, z); add(new THREE.ConeGeometry(1.2 - i * .3, .8, 8), decoM.snow, x, 7.1 + i * 1.3, z); }
    } else if (th.deco === 'tree') {
      add(new THREE.CylinderGeometry(.25, .35, 5, 7), decoM.trunk, x, 2.5, z);
      add(new THREE.SphereGeometry(2.4, 9, 7), decoM.leaf, x, 6, z); add(new THREE.SphereGeometry(1.7, 8, 6), decoM.leaf, x + .9, 7.4, z - .5);
    } else if (th.deco === 'chimney') {
      add(new THREE.CylinderGeometry(1.1, 1.5, 18, 10), decoM.brick, x, 9, z);
      add(new THREE.CylinderGeometry(1.15, 1.15, .6, 10), decoM.dark, x, 17.4, z);
    } else if (th.deco === 'crane') {
      add(new THREE.BoxGeometry(.8, 16, .8), decoM.steel, x, 8, z);
      const arm = add(new THREE.BoxGeometry(18, .7, .7), decoM.steel, x + (cx < 20 ? 7 : -7), 15.5, z);
      add(new THREE.BoxGeometry(.08, 6, .08), decoM.dark, arm.position.x + (cx < 20 ? 7 : -7), 12.3, z);
    }
  }
}
function buildMap() {
  if (builtMap === MAPS_KEY()) return;
  builtMap = MAPS_KEY();
  const th = THEMES[TID()] || THEMES.desert;
  for (const o of [...mapGroup.children]) { mapGroup.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.material !== floorM && !Object.values(MAT).includes(o.material)) { o.material.map.dispose(); o.material.dispose(); } }
  if (curTex) for (const t of Object.values(curTex)) t.dispose();
  curTex = makeTextures(th);
  MAT['#'].map = curTex.plaster; MAT['H'].map = curTex.metal; MAT['c'].map = curTex.wood; floorM.map = curTex.stone;
  for (const m of [...Object.values(MAT), floorM]) m.needsUpdate = true;
  camera.userData.sky.material.uniforms.top.value.setRGB(...th.sky[0]); camera.userData.sky.material.uniforms.hor.value.setRGB(...th.sky[1]);
  scene.fog.color.setHex(th.fog); hemi.color.setHex(th.hemi[0]); hemi.groundColor.setHex(th.hemi[1]); hemi.intensity = th.hemi[2];
  sun.color.setHex(th.sun[0]); sun.intensity = th.sun[1];

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GW * CS, GH * CS), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.set(GW * CS / 2, 0, GH * CS / 2); floor.receiveShadow = true; mapGroup.add(floor);
  const counts = { '#': 0, 'H': 0, 'c': 0 };
  for (const r of MAP) for (const ch of r) if (counts[ch] !== undefined) counts[ch]++;
  const inst = {}, idx = { '#': 0, 'H': 0, 'c': 0 };
  for (const k in counts) {
    const h = HEIGHTS[k], s = k === '#' ? CS : CS;
    const geo = new THREE.BoxGeometry(s, h, s);
    if (k === '#') { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * .99); }
    inst[k] = new THREE.InstancedMesh(geo, MAT[k], counts[k]); inst[k].castShadow = true; inst[k].receiveShadow = true; mapGroup.add(inst[k]);
  }
  const m = new THREE.Matrix4();
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) {
    const ch = MAP[z][x]; if (!inst[ch]) continue;
    // Внешние стены, которые никто не видит, не рисуем — но счётчик уже учтён
    m.makeTranslation(x * CS + CS / 2, HEIGHTS[ch] / 2, z * CS + CS / 2);
    inst[ch].setMatrixAt(idx[ch]++, m);
  }
  // Bake soft contact shadows into a single transparent ground layer.
  const shade=tex(GW*16,GH*16,ctx=>{
    ctx.shadowColor='#120a1bac';ctx.shadowBlur=7;
    ctx.fillStyle='#1c1427';
    for(let z=0;z<GH;z++)for(let x=0;x<GW;x++){
      if(MAP[z][x]==='#'||MAP[z][x]==='H')ctx.fillRect(x*16,z*16,16,16);
    }
  });
  shade.wrapS=shade.wrapT=THREE.ClampToEdgeWrapping;
  const groundShade=new THREE.Mesh(new THREE.PlaneGeometry(GW*CS,GH*CS),
    new THREE.MeshBasicMaterial({map:shade,transparent:true,opacity:.7,depthWrite:false}));
  groundShade.rotation.x=-Math.PI/2;groundShade.position.set(GW*CS/2,.008,GH*CS/2);
  mapGroup.add(groundShade);
  // Разметка точек
  for (const s of ['a', 'b']) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = 'rgba(224,102,58,.0)'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(200,60,30,.75)'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 110, 0, 7); g.stroke();
    g.fillStyle = 'rgba(200,60,30,.8)'; g.font = 'bold 170px Russo One, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.toUpperCase(), 128, 138);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false }));
    d.rotation.x = -Math.PI / 2; d.position.set(SITE_CENTER[s].x, .02, SITE_CENTER[s].z); mapGroup.add(d);
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(CS, CS), new THREE.MeshBasicMaterial({ color: 0xd0502a, transparent: true, opacity: .1, depthWrite: false }));
    zone.rotation.x = -Math.PI / 2;
    const zg = new THREE.InstancedMesh(zone.geometry, zone.material, SITES[s].length);
    SITES[s].forEach(([x, z], i) => { const mm = new THREE.Matrix4().makeRotationX(-Math.PI / 2); mm.setPosition(x * CS + CS / 2, .015, z * CS + CS / 2); zg.setMatrixAt(i, mm); });
    mapGroup.add(zg);
  }
  addDeco(th);
  if (th.boxes && inst.H && idx.H) { const c = new THREE.Color(); for (let i = 0; i < idx.H; i++) { c.setHex(th.boxes[(i * 7 + (i >> 2)) % th.boxes.length]); inst.H.setColorAt(i, c); } inst.H.instanceColor.needsUpdate = true; }
  else if (inst.H && inst.H.instanceColor) inst.H.instanceColor = null;
  addThemeProps(th, inst);
  drawRadarBg();
}
// ---------- Объекты, которые отличают карты (на столкновения не влияют) ----------
let mapAnim = null;
const cellsOf = ch => { const o = []; for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) if (MAP[z][x] === ch) o.push([x, z]); return o; };
const isBorder = (x, z) => x === 0 || z === 0 || x === GW - 1 || z === GH - 1;
function instanced(geo, mat, list, cast = true) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length)); im.count = list.length;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  list.forEach((it, i) => { e.set(0, it.ry || 0, it.rz || 0); q.setFromEuler(e); sc.set(it.sx || 1, it.sy || 1, it.sz || 1); m.compose(v.set(it.x, it.y, it.z), q, sc); im.setMatrixAt(i, m); if (it.c != null) im.setColorAt(i, new THREE.Color(it.c)); });
  im.castShadow = cast; im.receiveShadow = true; mapGroup.add(im); return im;
}
const propM = {
  white: new THREE.MeshLambertMaterial({ color: 0xffffff }), snow: new THREE.MeshLambertMaterial({ color: 0xf6f9fc }),
  ice: new THREE.MeshLambertMaterial({ color: 0xcfe6f5, transparent: true, opacity: .85 }),
  roof: new THREE.MeshLambertMaterial({ color: 0x6a3d2c }), steel: new THREE.MeshLambertMaterial({ color: 0x4a4d52 }),
  pipe: new THREE.MeshLambertMaterial({ color: 0x7d8a6a }), lamp: new THREE.MeshBasicMaterial({ color: 0xfff1c0 }),
  dark: new THREE.MeshLambertMaterial({ color: 0x2a2a2a }), yellow: new THREE.MeshLambertMaterial({ color: 0xe0b021 }),
};
function addThemeProps(th, inst) {
  mapAnim = null;
  const R = (a => () => { a = (a * 16807) % 2147483647; return a / 2147483647; })(12345);
  if (TID() === 'port') {
    // Контейнеры: каждый ряд из H — отдельный контейнер с рёбрами и дверями
    inst.H.visible = false;
    const seen = new Set(), boxes = [], doors = [], ribs = [];
    for (const [x0, z0] of cellsOf('H')) {
      if (seen.has(x0 + ',' + z0)) continue;
      let x1 = x0; while (MAP[z0][x1 + 1] === 'H') x1++;
      for (let x = x0; x <= x1; x++) seen.add(x + ',' + z0);
      const len = (x1 - x0 + 1) * CS - .1, cx = (x0 + x1 + 1) / 2 * CS, cz = z0 * CS + CS / 2, col = th.boxes[Math.floor(R() * th.boxes.length)];
      boxes.push({ x: cx, y: 1.1, z: cz, sx: len, sy: 2.18, sz: CS - .12, c: col });
      const end = R() < .5 ? -1 : 1;
      doors.push({ x: cx + end * (len / 2 + .02), y: 1.1, z: cz, sx: .06, sy: 2.05, sz: CS - .25 });
      for (let i = 0; i <= Math.floor(len / .6); i++) ribs.push({ x: cx - len / 2 + i * .6, y: 1.1, z: cz, sx: .07, sy: 2.2, sz: CS - .08, c: col });
    }
    instanced(new THREE.BoxGeometry(1, 1, 1), MAT.H, boxes);
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.steel, doors, false);
    instanced(new THREE.BoxGeometry(1, 1, 1), MAT.H, ribs, false);
    // Штабеля контейнеров за внешней стеной — вид на контейнерный терминал
    const stack = [];
    for (let i = 0; i < GW; i += 3) for (const [x, z, ry] of [[i, -1.5, 0], [i, GH + .5, 0], [-1.5, i, Math.PI / 2], [GW + .5, i, Math.PI / 2]])
      for (let lv = 0; lv < 1 + Math.floor(R() * 3); lv++) stack.push({ x: x * CS + CS / 2, y: 1.3 + lv * 2.6, z: z * CS + CS / 2, ry, sx: 5.8, sy: 2.55, sz: 2.4, c: th.boxes[Math.floor(R() * th.boxes.length)] });
    instanced(new THREE.BoxGeometry(1, 1, 1), MAT.H, stack, false);
    // Жёлтые тумбы-кнехты и фонари на стенах
    const posts = cellsOf('#').filter(([x, z]) => !isBorder(x, z) && R() < .06).map(([x, z]) => ({ x: x * CS + CS / 2, y: 5.4, z: z * CS + CS / 2 }));
    instanced(new THREE.CylinderGeometry(.08, .08, 2.4, 6), propM.steel, posts);
    instanced(new THREE.BoxGeometry(.5, .2, .5), propM.lamp, posts.map(p => ({ ...p, y: 6.6 })), false);
  } else if (TID() === 'winter') {
    // Снег на стенах и ящиках, сосульки
    const caps = [];
    for (const ch of ['#', 'H', 'c']) for (const [x, z] of cellsOf(ch)) caps.push({ x: x * CS + CS / 2, y: HEIGHTS[ch] + .1, z: z * CS + CS / 2, sx: CS + .14, sy: .22 + R() * .12, sz: CS + .14 });
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.snow, caps);
    const icic = [];
    for (const [x, z] of cellsOf('#')) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= GW || nz >= GH || MAP[nz][nx] === '#' || R() > .35) continue;
      icic.push({ x: x * CS + CS / 2 + dx * (CS / 2 + .03) + (dz ? (R() - .5) * 1.6 : 0), y: 3.8, z: z * CS + CS / 2 + dz * (CS / 2 + .03) + (dx ? (R() - .5) * 1.6 : 0), sx: 1, sy: .6 + R() * .7, sz: 1 });
    }
    instanced(new THREE.ConeGeometry(.07, 1, 5).rotateX(Math.PI), propM.ice, icic, false);
    // Сугробы у стен (низкие, сквозь них можно пройти)
    const drifts = [];
    for (let z = 1; z < GH - 1; z++) for (let x = 1; x < GW - 1; x++) {
      if (MAP[z][x] === '#' || MAP[z][x] === 'H' || MAP[z][x] === 'c') continue;
      if (['#'].includes(MAP[z - 1][x]) && R() < .4) drifts.push({ x: x * CS + CS / 2, y: 0, z: z * CS + .05, sx: 1.9, sy: .14, sz: .5 });
    }
    instanced(new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), propM.snow, drifts, false);
    // Домики с крышами за внешней стеной
    const roofGeo = new THREE.CylinderGeometry(1, 1, 1, 3, 1).rotateZ(Math.PI / 2), roofs = [], snowRoof = [], walls = [];
    for (let i = 1; i < GW; i += 5) for (const [x, z, ry] of [[i, -2, 0], [i, GH + 1, 0], [-2, i, Math.PI / 2], [GW + 1, i, Math.PI / 2]]) {
      const px = x * CS, pz = z * CS;
      walls.push({ x: px, y: 2.5, z: pz, ry, sx: 7, sy: 5, sz: 5, c: [0x7a4a32, 0x5f6f84, 0x8a6a3a][Math.floor(R() * 3)] });
      roofs.push({ x: px, y: 6.3, z: pz, ry, sx: 7.6, sy: 2.6, sz: 3.4 });
      snowRoof.push({ x: px, y: 6.55, z: pz, ry, sx: 7.7, sy: 2.5, sz: 3.3 });
    }
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.white, walls, false);
    instanced(roofGeo, propM.roof, roofs, false);
    instanced(roofGeo, propM.snow, snowRoof, false);
    // Падающий снег вокруг камеры
    const N = TOUCH ? 700 : 1600, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (R() - .5) * 60; pos[i * 3 + 1] = R() * 22; pos[i * 3 + 2] = (R() - .5) * 60; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const flakes = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: .09, transparent: true, opacity: .9, depthWrite: false }));
    flakes.frustumCulled = false; mapGroup.add(flakes);
    mapAnim = dt => {
      const a = g.attributes.position.array, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      for (let i = 0; i < N; i++) {
        let y = a[i * 3 + 1] - dt * (1.2 + (i % 5) * .15); if (y < cy - 8) y += 22; a[i * 3 + 1] = y;
        a[i * 3] += Math.sin(y + i) * dt * .3;
        if (a[i * 3] - cx > 30) a[i * 3] -= 60; else if (a[i * 3] - cx < -30) a[i * 3] += 60;
        if (a[i * 3 + 2] - cz > 30) a[i * 3 + 2] -= 60; else if (a[i * 3 + 2] - cz < -30) a[i * 3 + 2] += 60;
      }
      g.attributes.position.needsUpdate = true;
    };
  } else if (TID() === 'factory') {
    // Бочки вместо ящиков
    inst.c.visible = false;
    const barrels = [], rims = [];
    for (const [x, z] of cellsOf('c')) for (const [ox, oz] of [[-.45, -.45], [.45, .45], [.45, -.45], [-.45, .45]]) {
      const col = [0x2f5f9a, 0xc0392b, 0xd4a017, 0x3c7a4a][Math.floor(R() * 4)];
      barrels.push({ x: x * CS + CS / 2 + ox, y: .53, z: z * CS + CS / 2 + oz, sy: 1.05, c: col, ry: R() * 3 });
      rims.push({ x: x * CS + CS / 2 + ox, y: .35, z: z * CS + CS / 2 + oz });
      rims.push({ x: x * CS + CS / 2 + ox, y: .75, z: z * CS + CS / 2 + oz });
    }
    instanced(new THREE.CylinderGeometry(.48, .48, 1, 12), propM.white, barrels);
    instanced(new THREE.TorusGeometry(.49, .03, 4, 14).rotateX(Math.PI / 2), propM.dark, rims, false);
    // Трубы по верху длинных стен
    const pipes = [], fl = [];
    for (let z = 1; z < GH - 1; z++) { let x = 0; while (x < GW) { if (MAP[z][x] !== '#') { x++; continue; } let e = x; while (e + 1 < GW && MAP[z][e + 1] === '#') e++; const len = e - x + 1; if (len >= 5 && !(z === 0 || z === GH - 1)) { pipes.push({ x: (x + e + 1) / 2 * CS, y: 4.65, z: z * CS + CS / 2, sx: len * CS, rz: 0 }); for (let k = x; k <= e; k += 3) fl.push({ x: k * CS + CS / 2, y: 4.65, z: z * CS + CS / 2 }); } x = e + 1; } }
    instanced(new THREE.CylinderGeometry(.28, .28, 1, 10).rotateZ(Math.PI / 2), propM.pipe, pipes);
    instanced(new THREE.CylinderGeometry(.36, .36, .14, 10).rotateZ(Math.PI / 2), propM.steel, fl, false);
    // Перекрытия цеха: балки над картой и лампы
    const beams = [], lamps = [];
    for (let i = 4; i < GH; i += 6) { beams.push({ x: GW * CS / 2, y: 8.5, z: i * CS, sx: GW * CS, sy: .6, sz: .5 }); for (let j = 4; j < GW; j += 8) lamps.push({ x: j * CS, y: 7.6, z: i * CS }); }
    for (let j = 5; j < GW; j += 10) beams.push({ x: j * CS, y: 8.95, z: GH * CS / 2, sx: .5, sy: .4, sz: GH * CS });
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.yellow, beams, false);
    instanced(new THREE.CylinderGeometry(.5, .7, .3, 10), propM.steel, lamps.map(l => ({ ...l, y: 7.9 })), false);
    instanced(new THREE.CylinderGeometry(.45, .45, .06, 10), propM.lamp, lamps, false);
    instanced(new THREE.BoxGeometry(.04, 1, .04), propM.dark, lamps.map(l => ({ ...l, y: 8.3, sy: .8 })), false);
  } else if (TID() === 'metro') {
    // Рельсы на путях, шпалы, вагоны, балки и лампы над станцией
    const rails = [], sleepers = [];
    if (builtMap === 'metro') for (const z of [17, 18, 25, 26]) for (let x = 1; x < GW - 1; x++) { if (MAP[z][x] === '#') continue; for (const o of [-.55, .55]) rails.push({ x: x * CS + CS / 2, y: .06, z: z * CS + CS / 2 + o, sx: CS, sy: .12, sz: .1 }); sleepers.push({ x: x * CS + CS / 2, y: .02, z: z * CS + CS / 2, sx: .3, sy: .04, sz: 1.6 }, { x: x * CS + 1.5, y: .02, z: z * CS + CS / 2, sx: .3, sy: .04, sz: 1.6 }); }
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.steel, rails, false);
    instanced(new THREE.BoxGeometry(1, 1, 1), decoM.trunk, sleepers, false);
    const wins = [];
    for (const [x, z] of cellsOf('H')) if (MAP[z][x - 1] === 'H' || MAP[z][x + 1] === 'H') for (const side of [-1, 1]) if (MAP[z + side] && MAP[z + side][x] !== 'H') wins.push({ x: x * CS + CS / 2, y: 1.45, z: z * CS + CS / 2 + side * 1.005, sx: 1.4, sy: .6, sz: .02 });
    instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xbfd8ee }), wins, false);
    const beams = [], lamps = [];
    for (let z = 17; z <= 26; z += 3) { beams.push({ x: GW * CS / 2, y: 6.2, z: z * CS + 1, sx: (GW - 4) * CS, sy: .4, sz: .4 }); for (let x = 4; x < GW - 2; x += 5) lamps.push({ x: x * CS, y: 5.9, z: z * CS + 1, sx: 1.6, sy: .08, sz: .3 }); }
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.steel, beams, false);
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.lamp, lamps, false);
  } else if (TID() === 'village') {
    // Тюки сена вместо ящиков, черепица по верху стен
    inst.c.visible = false;
    const hay = [];
    for (const [x, z] of cellsOf('c')) hay.push({ x: x * CS + CS / 2, y: .52, z: z * CS + CS / 2, sx: 1.9, sy: 1.04, sz: 1.9, ry: (R() - .5) * .2 });
    instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xd8b44a }), hay);
    const caps = [];
    for (const [x, z] of cellsOf('#')) if (!isBorder(x, z)) caps.push({ x: x * CS + CS / 2, y: 4.35, z: z * CS + CS / 2, sx: CS + .3, sy: .3, sz: CS + .3 });
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.roof, caps);
    const fence = [];
    for (let i = 0; i < GW; i += 1) for (const [x, z] of [[i, -.6], [i, GH - .4]]) fence.push({ x: x * CS + CS / 2, y: 1, z: z * CS, sx: .15, sy: 2, sz: .15 });
    instanced(new THREE.BoxGeometry(1, 1, 1), decoM.trunk, fence, false);
  } else if (TID() === 'tower') {
    // Город вокруг: башни-соседи, внизу — далёкие улицы
    const city = [];
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = 70 + R() * 50; city.push({ x: GW * CS / 2 + Math.cos(a) * r, y: -20, z: GH * CS / 2 + Math.sin(a) * r, sx: 12 + R() * 14, sy: 50 + R() * 90, sz: 12 + R() * 14, c: [0x8fa6bd, 0x6d7f93, 0xa9b6c4, 0x5b6c80][Math.floor(R() * 4)] }); }
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.white, city, false);
    const rail = [];
    for (let i = 0; i < GW; i++) for (const [x, z, ry] of [[i + .5, -.1, 0], [i + .5, GH + .1, 0], [-.1, i + .5, Math.PI / 2], [GW + .1, i + .5, Math.PI / 2]]) rail.push({ x: x * CS, y: 4.5, z: z * CS, ry, sx: CS, sy: .1, sz: .1 });
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.steel, rail, false);
    const screens = [];
    for (const [x, z] of cellsOf('c')) screens.push({ x: x * CS + CS / 2, y: 1.3, z: z * CS + CS / 2, sx: .7, sy: .45, sz: .05, ry: R() < .5 ? 0 : Math.PI / 2 });
    instanced(new THREE.BoxGeometry(1, 1, 1), propM.dark, screens, false);
    const leds = [];
    for (const [x, z] of cellsOf('H')) for (let k = 0; k < 4; k++) leds.push({ x: x * CS + CS / 2 + (R() - .5) * 1.4, y: .4 + k * .45, z: z * CS + CS / 2 + (R() < .5 ? -1.01 : 1.01), sx: .08, sy: .05, sz: .02, c: R() < .7 ? 0x33ff77 : 0xff5533 });
    instanced(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), leds, false);
  } else if (TID() === 'desert') {
    // Дальний план за границей арены. Два общих набора геометрии без теней.
    const blocks = [], domes = [];
    for (let side = 0; side < 4; side++) {
      const alongX = side % 2 === 0;
      const facing = side < 2 ? 1 : -1;
      const length = (alongX ? GW : GH) * CS;
      for (let i = -8; i < length + 10; i += 7) {
        const offset = 9 + R() * 12;
        const edge = facing > 0 ? -offset : (alongX ? GH : GW) * CS + offset;
        const h = 9 + R() * 14, w = 5 + R() * 4;
        const wall = [0xbe8d67,0xd7ae82,0xb57249,0xe3c8a2][Math.floor(R()*4)];
        function block(u,y,v,width,height,depth,c){
          blocks.push({x:alongX?i+u:edge+v*facing,z:alongX?edge+v*facing:i+u,
            y,sx:alongX?width:depth,sy:height,sz:alongX?depth:width,c});
        }
        block(0,h/2,0,w,h,5,wall);
        block(0,h,0,w+.4,.36,5.4,0x875b42);
        for(let row=h-2;row>4;row-=3){
          for(let j=-1;j<=1;j++)block(j*w*.29,row,2.51,.84,1.45,.09,0x433833);
        }
        if(R()<.22){
          domes.push({x:alongX?i:edge,z:alongX?edge:i,y:h,sx:2.4,sy:2.15,sz:2.4,c:0x437e80});
          block(0,h+2,0,.09,2,.09,0xc38a36);
        }else if(R()<.5){
          block(0,h+1.05,0,w*.58,2,3,wall);
          block(1,h+2.9,0,.06,2,.06,0x483e35);
        }
      }
    }
    instanced(new THREE.BoxGeometry(),propM.white,blocks,false);
    if(domes.length)instanced(new THREE.SphereGeometry(1,16,8,0,Math.PI*2,0,Math.PI/2),propM.white,domes,false);
    // Пустыня: навесы из ткани над некоторыми проходами у стен
    const cloth = [];
    for (const [x, z] of cellsOf('#')) if (!isBorder(x, z) && R() < .035) cloth.push({ x: x * CS + CS / 2, y: 4.3, z: z * CS + CS / 2, sx: 2.2, sy: .05, sz: 2.2, c: [0xb8432f, 0x2f6aa8, 0xd9a030][Math.floor(R() * 3)] });
    if (cloth.length) instanced(new THREE.BoxGeometry(1, 1, 1), propM.white, cloth, false);
  }
}
const MAPS_KEY = () => curMapId;
const TID = () => (MAPS[builtMap] && MAPS[builtMap].theme) || builtMap;
let curMapId = 'desert';
function applyMap(id) { curMapId = setMap(id); buildMap(); buildCrates(); }

// ---------------- Косметика игрока: кредиты, ножи, скины ----------------
const inv = Object.assign({ coins: 300, knives: ['tactical'], knife: 'tactical', owned: {}, eq: {}, stk: {}, st: {}, looks: {}, look: [-1, -1] }, store.get('inv', {}));
if (!KNIVES[inv.knife]) inv.knife = 'tactical';
if (!Array.isArray(inv.look)) inv.look = [-1, -1];
function saveInv() { store.set('inv', inv); }
const myCos = () => ({ kn: inv.knife, eq: inv.eq, st: inv.st, lk: (inv.look[0] + 1) + 7 * (inv.look[1] + 1), rk: PROG.rankOf(), fc: myFC });
// Внешность бойца из закодированного p.lk: по варианту на каждую команду (−1 — случайный)
const lookOf = p => { const l = p.lk | 0; if (l <= 0) return -1; return p.team === 0 ? (l % 7) - 1 : ((l / 7) | 0) - 1; };
const mySkin = wk => inv.eq[wk] || 'none';
let coinT = 0;
function addCoins(n, why) {
  inv.coins += n; saveInv();
  const el = $('coinpop'); if (!el) return;
  el.textContent = '+' + n + ' кр.' + (why ? ' · ' + why : ''); el.classList.remove('hidden'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); coinT = 1.6;
}

PROG.hooks({ coins: (n, why) => addCoins(n, why), note: (t, big) => { if (inGame) showSub(t, big ? 3.5 : 2.5); if (big) SND.caseWin(2); } });

// ---------------- Модели бойцов ----------------
const models = new Map();
const hashId = s => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
function makeChar(team, variant, look) { const c = MDL.makeChar(team, variant, look); scene.add(c); return c; }
const wkOf = p => p.cur === 'knife' ? 'knife' : p.cur === 'nade' ? (p.nt || 'he') : (p.cur === 'primary' && p.prim) ? p.prim : (p.sec || 'pistol');
const skinOf = (p, wk) => p.eq ? (p.eq[wk] || 'none') : (p.sk || 'none');
function buildItem(wk, skin, kn, stk) {
  if (wk === 'knife') return MDL.buildKnife(kn || 'tactical', skin);
  if (WEAPONS[wk] && WEAPONS[wk].nade) return MDL.buildNade(wk);
  return MDL.buildGun(MODEL_OF[wk] || 'glock', skin, STICKERS[stk] ? stk : null);
}

// ---------------- Оружие в руках (вид от первого лица) ----------------
const vm = new THREE.Group(); camera.add(vm);
const vmCache = new Map(); let vmCur = null;
const myTeam = () => (me() ? me().team : 1);
// Положение модели в руках: нож и граната держатся иначе, чем ствол
const VM_POSE = { knife: { p: [.02, .02, -.02], r: [.35, .3, -.2], s: 1.7 }, nade: { p: [.03, .04, -.06], r: [.1, .2, 0], s: 1.6 }, pistol: { p: [-.02, .05, -.02], r: [.025, .15, -.085], s: 1.48 }, gun: { p: [0, 0, 0], r: [.025, .16, -.05], s: 1 } };
function getVM() {
  const wk = curW(), skin = wk === 'knife' ? mySkin('knife') : mySkin(wk), key = wk + '|' + skin + '|' + (wk === 'knife' ? inv.knife : '') + '|' + myTeam() + '|' + (inv.st[wk] || '');
  if (vmCur && vmCur.userData.key === key) return vmCur;
  let g = vmCache.get(key);
  if (!g) {
    g = buildItem(wk, skin, inv.knife, inv.st[wk]); MDL.addArms(g, myTeam());
    const h = g.userData.hands || {}, pose = VM_POSE[h.knife ? 'knife' : h.nade ? 'nade' : h.pistol ? 'pistol' : 'gun'];
    g.userData.key = key; g.userData.pose = pose; g.position.set(...pose.p); g.rotation.set(...pose.r); g.scale.setScalar(pose.s);
    g.traverse(o => { o.renderOrder = 10; if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    g.visible = false; vm.add(g); vmCache.set(key, g);
  }
  if (vmCur && vmCur !== g) vmCur.visible = false;
  vmCur = g; return g;
}
const flashTex = tex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(.3, 'rgba(255,200,80,.9)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
flash.scale.set(.22, .22, 1); flash.visible = false; flash.renderOrder = 11; vm.add(flash);
const flashLight = new THREE.PointLight(0xffc070, 0, 8, 2); camera.add(flashLight); flashLight.position.set(0, 0, -.6);
const vmBase = new THREE.Vector3(.19, -.183, -.485); vm.scale.setScalar(.72);
const vmTip = () => { const v = getVM(), t = v.userData.tip.clone(); v.localToWorld(t); return t; };

// Трассеры и следы
const tracers = [];
const trMat = new THREE.LineBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: .8 });
function tracer(a, b) {
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a), new THREE.Vector3(...b)]);
  const l = new THREE.Line(g, trMat.clone()); scene.add(l); tracers.push({ o: l, t: .08 });
}
const puffs = [];
const puffTex = tex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
function puff(p, color, size = .35) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color, transparent: true, depthWrite: false }));
  s.position.set(...p); s.scale.set(size, size, 1); scene.add(s); puffs.push({ o: s, t: .45, s: size });
}
// ---------------- Следы от пуль, кровь, гильзы ----------------
const holeTex = tex(32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(10,8,6,1)'); gr.addColorStop(.35, 'rgba(25,20,15,.9)'); gr.addColorStop(.6, 'rgba(60,50,40,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); });
const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
const holeGeo = new THREE.PlaneGeometry(.13, .13), holes = [];
function decal(mat, pos, n, size, life) {
  const m = new THREE.Mesh(holeGeo, mat); m.scale.setScalar(size / .13);
  m.position.set(pos[0] + n[0] * .012, pos[1] + n[1] * .012, pos[2] + n[2] * .012);
  m.lookAt(pos[0] + n[0], pos[1] + n[1], pos[2] + n[2]); m.rotateZ(Math.random() * 6);
  scene.add(m); holes.push({ m, t: life, life });
  while (holes.length > 110) { const o = holes.shift(); scene.remove(o.m); }
  return m;
}
// Нормаль поверхности, в которую попала пуля (стены — блоки сетки)
function surfNormal(e, d) {
  if (e[1] < .03) return [0, 1, 0];
  const cx = toCell(e[0] + d[0] * .03), cz = toCell(e[2] + d[2] * .03), h = blockH(cx, cz);
  if (!h) return null;
  if (e[1] > h - .03) return [0, 1, 0];
  const lx = e[0] - cx * CS, lz = e[2] - cz * CS, dx = Math.min(lx, CS - lx), dz = Math.min(lz, CS - lz);
  return dx < dz ? [lx < CS / 2 ? -1 : 1, 0, 0] : [0, 0, lz < CS / 2 ? -1 : 1];
}
function bulletHole(e, d) { const n = surfNormal(e, d); if (n) decal(holeMat, e, n, .09 + Math.random() * .04, 25); }
const bloodTex = tex(64, 64, g => { g.fillStyle = 'rgba(120,8,8,.85)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(32 + (Math.random() - .5) * 34, 32 + (Math.random() - .5) * 34, 3 + Math.random() * 9, 0, 7); g.fill(); } });
const bloodMat = new THREE.MeshBasicMaterial({ map: bloodTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
function bloodSplat(e) { if (!settings.blood) return; decal(bloodMat, [e[0] + (Math.random() - .5) * .6, .005, e[2] + (Math.random() - .5) * .6], [0, 1, 0], .5 + Math.random() * .5, 12); }
const shells = [], shellGeo = new THREE.CylinderGeometry(.006, .006, .026, 6), shellMat = new THREE.MeshStandardMaterial({ color: 0xc8a040, metalness: .8, roughness: .35 }), shellRed = new THREE.MeshStandardMaterial({ color: 0xb02a20, metalness: .2, roughness: .5 });
function ejectShell(w) {
  if (w.melee || w.nade) return;
  const yw = L.yaw, fx = -Math.sin(yw), fz = -Math.cos(yw), rx = Math.cos(yw), rz = -Math.sin(yw), ey = L.y + 1.62 - .47 * L.crH;
  const m = shells.length > 40 ? shells.shift().m : new THREE.Mesh(shellGeo, w.pellets ? shellRed : shellMat);
  m.material = w.pellets ? shellRed : shellMat; m.scale.setScalar(w.pellets ? 1.8 : 1);
  m.position.set(L.x + rx * .1 + fx * .32, ey - .09, L.z + rz * .1 + fz * .32); scene.add(m);
  const sp = 1.4 + Math.random();
  shells.push({ m, v: [rx * sp + fx * .3 + L.vx, 1.6 + Math.random(), rz * sp + fz * .3 + L.vz], t: 1.6, b: 0 });
}
function updateShells(dt) {
  for (let i = shells.length - 1; i >= 0; i--) {
    const s = shells[i]; s.t -= dt;
    if (s.t <= 0) { scene.remove(s.m); shells.splice(i, 1); continue; }
    s.v[1] -= 12 * dt; s.m.position.x += s.v[0] * dt; s.m.position.y += s.v[1] * dt; s.m.position.z += s.v[2] * dt;
    s.m.rotation.x += dt * 14; s.m.rotation.z += dt * 9;
    if (s.m.position.y < .01) { s.m.position.y = .01; if (s.v[1] < -1 && s.b < 2) { s.b++; SND.shell(); } s.v[1] = Math.abs(s.v[1]) * .3; s.v[0] *= .5; s.v[2] *= .5; }
  }
  for (let i = holes.length - 1; i >= 0; i--) { const h = holes[i]; h.t -= dt; if (h.t < 3) h.m.material === bloodMat ? (h.m.visible = h.t > 0) : (h.m.visible = h.t > 0); if (h.t <= 0) { scene.remove(h.m); holes.splice(i, 1); } }
}
function clearDecals() { for (const h of holes) scene.remove(h.m); holes.length = 0; for (const s of shells) scene.remove(s.m); shells.length = 0; }

// ---------------- Деревянные ящики: разбиваются от выстрелов (только картинка) ----------------
const crates = [], planks = [];
let crateMat = null;
function buildCrates() {
  for (const c of crates) scene.remove(c.m); crates.length = 0;
  crateMat = crateMat || new THREE.MeshLambertMaterial(); crateMat.map = curTex.wood; crateMat.needsUpdate = true;
  let seed = 0; for (const ch of curMapId) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return (seed >>> 8) / 16777216; };
  const spots = [];
  for (let z = 1; z < GH - 1; z++) for (let x = 1; x < GW - 1; x++) {
    if (cellAt(x, z) !== '.') continue;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => cellAt(x + dx, z + dz) === '#');
    if (nb.length === 1) spots.push([x, z, nb[0]]);
  }
  for (let i = 0; i < 22 && spots.length; i++) {
    const [x, z, [dx, dz]] = spots.splice(rnd() * spots.length | 0, 1)[0];
    const n = rnd() < .3 ? 2 : 1, sz = .5 + rnd() * .15;
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), crateMat); m.castShadow = true; m.receiveShadow = true;
      const px = x * CS + CS / 2 + dx * (CS / 2 - sz / 2 - .05) + (rnd() - .5) * .3, pz = z * CS + CS / 2 + dz * (CS / 2 - sz / 2 - .05) + (rnd() - .5) * .3;
      m.position.set(px, sz / 2 + k * sz, pz); m.rotation.y = rnd() * .6; scene.add(m);
      crates.push({ m, h: sz / 2, broken: false });
    }
  }
}
function crateHits(o, e) {
  const d = [e[0] - o[0], e[1] - o[1], e[2] - o[2]];
  for (const c of crates) {
    if (c.broken) continue;
    const p = c.m.position; let t0 = 0, t1 = 1, ok = true;
    for (let a = 0; a < 3 && ok; a++) {
      const mn = [p.x, p.y, p.z][a] - c.h, mx = [p.x, p.y, p.z][a] + c.h;
      if (Math.abs(d[a]) < 1e-9) { if (o[a] < mn || o[a] > mx) ok = false; continue; }
      let ta = (mn - o[a]) / d[a], tb = (mx - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta];
      t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false;
    }
    if (ok) breakCrate(c);
  }
}
function breakCrate(c) {
  c.broken = true; c.m.visible = false; const p = c.m.position;
  SND.crack(Math.hypot(p.x - L.x, p.z - L.z), panOf(p.x, p.z));
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(c.h * 2 * (.4 + Math.random() * .5), .04, .1), crateMat);
    m.position.set(p.x + (Math.random() - .5) * c.h, p.y + (Math.random() - .5) * c.h, p.z + (Math.random() - .5) * c.h); scene.add(m);
    planks.push({ m, v: [(Math.random() - .5) * 4, 2 + Math.random() * 3, (Math.random() - .5) * 4], r: [Math.random() * 9, Math.random() * 9], t: 3 });
  }
  puff([p.x, p.y, p.z], 0xa8743c, .8);
}
function updatePlanks(dt) {
  for (let i = planks.length - 1; i >= 0; i--) {
    const k = planks[i]; k.t -= dt; if (k.t <= 0) { scene.remove(k.m); planks.splice(i, 1); continue; }
    if (k.m.position.y > .03) { k.v[1] -= 12 * dt; k.m.position.x += k.v[0] * dt; k.m.position.y += k.v[1] * dt; k.m.position.z += k.v[2] * dt; k.m.rotation.x += k.r[0] * dt; k.m.rotation.y += k.r[1] * dt; }
    else { k.m.position.y = .03; k.m.rotation.x = 0; k.m.rotation.z = 0; }
  }
}
function resetCrates() { for (const c of crates) { c.broken = false; c.m.visible = true; } }

const remoteFlash = [];
function muzzleAt(pos) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.copy(pos); s.scale.set(.5, .5, 1); scene.add(s); remoteFlash.push({ o: s, t: .05 }); }

// ---------------- Игровой процесс ----------------
const me = () => S.players.get(myId);
const curW = () => L.cur === 'knife' ? 'knife' : L.cur === 'nade' ? L.nt : (L.cur === 'primary' && L.prim) ? L.prim : (L.sec || 'pistol');
const nadeCount = t => { const p = me(); return p ? (p[NADE_KEY[t]] || 0) : 0; };
function refill(slot) { const k = slot === 'pistol' ? (L.sec || 'pistol') : L.prim; if (!k) return; const w = WEAPONS[k]; L.ammo[slot] = [w.mag, w.res]; }

function startRole(r) {
  role = r; inGame = true; overText = null; PROG.matchStart(S.mode, curMapId);
  $('menu').classList.add('hidden'); $('lobby').classList.add('hidden'); $('hud').classList.remove('hidden');
  SND.initAudio(); SND.setVolume(settings.vol);
  showCenter('', ''); requestLock();
  if (TOUCH) {
    $('touch').classList.remove('hidden'); document.body.classList.add('touch'); applyLayout();
    try { const r = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen({ navigationUI: 'hide' }); if (r && r.then) r.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {}
  }
}
function requestLock() { if (DEBUG || TOUCH) { locked = true; paused = false; $('pause').classList.add('hidden'); return; } const c = renderer.domElement; try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  if (!inGame) return;
  if (locked) { paused = false; $('pause').classList.add('hidden'); }
  else if (!$('buy').classList.contains('hidden')) { /* магазин открыт */ }
  else { paused = true; $('pause').classList.remove('hidden'); $('pausenote').textContent = role === 'solo' ? 'Игра на паузе. Кликните, чтобы продолжить.' : 'Онлайн-игра не останавливается. Кликните, чтобы вернуться.'; }
});
renderer.domElement.addEventListener('click', () => { if (inGame && !locked) requestLock(); });

addEventListener('keydown', e => {
  if (!inGame || e.target.tagName === 'INPUT') return;
  const k = e.code; keys[k] = true;
  if (k === 'Tab') { e.preventDefault(); $('board').classList.remove('hidden'); renderBoard(); }
  if (k === 'KeyB') toggleBuy();
  if (k === 'Escape' && !$('buy').classList.contains('hidden')) { closeBuy(); return; }
  if (k === 'KeyR') startReload();
  if (!$('qcmenu').classList.contains('hidden') && /^Digit\d$/.test(k)) { sendQC((+k.slice(5) + 9) % 10); return; }
  if (k === 'KeyZ') { toggleQC(); return; }
  if (k === 'KeyF') startInspect();
  if (k === 'Digit1' && L.prim) switchW('primary');
  if (k === 'Digit2') switchW('pistol');
  if (k === 'Digit3') switchW('knife');
  if (k === 'Digit4' || k === 'KeyG') switchW('nade');
  if (k === 'KeyQ') switchW(L.cur === 'primary' ? 'pistol' : L.prim ? 'primary' : 'knife');
  if (k === 'Space') { e.preventDefault(); jump(); }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Tab') $('board').classList.add('hidden'); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; });
addEventListener('mousemove', e => {
  if (!inGame || !locked || paused) return;
  const s = .0022 * settings.sens * (L.scoped ? .3 : 1);
  L.yaw -= e.movementX * s; L.pitch = Math.max(-1.5, Math.min(1.5, L.pitch - e.movementY * s));
});
addEventListener('mousedown', e => {
  if (!inGame || !locked) return;
  if (e.button === 0) { mouseDown = true; L.clicked = true; }
  if (e.button === 2 && WEAPONS[curW()].zoom) { L.scoped = !L.scoped; }
  if (e.button === 2 && curW() === 'knife') L.heavyReq = true;
});
addEventListener('wheel', e => {
  if (!inGame || !locked || paused || !$('buy').classList.contains('hidden')) return;
  const order = ['primary', 'pistol', 'knife'].filter(s => s !== 'primary' || L.prim), i = order.indexOf(L.cur);
  switchW(order[(i + (e.deltaY > 0 ? 1 : order.length - 1) + (i < 0 ? 1 : 0)) % order.length]);
}, { passive: true });
addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; });
addEventListener('contextmenu', e => { if (inGame) e.preventDefault(); });

function jump() { if (L.y <= 0 && canMove() && me() && me().alive) L.vy = 4.4; }
function canMove() { const p = me(); return p && p.alive && (S.ph === 'live' || S.ph === 'end'); }
function switchW(slot) {
  if (slot === 'primary' && !L.prim) return;
  if (me() && me().ko && slot !== 'knife') { showSub('В этом уровне — только нож', 1); return; }
  if (slot === 'nade') {
    const avail = NADE_TYPES.filter(t => nadeCount(t) > 0);
    if (!avail.length) { showSub('Гранат нет — купите в магазине (B)', 1.3); return; }
    if (L.cur === 'nade') { L.nt = avail[(avail.indexOf(L.nt) + 1) % avail.length]; L.swap = .25; L.throwT = 0; return; }   // повторное нажатие — следующая граната
    if (!avail.includes(L.nt)) L.nt = avail[0];
  }
  if (slot === L.cur) return;
  if (L.cur === 'primary' || L.cur === 'pistol') L.prevGun = L.cur;
  L.prevCur = L.cur; L.cur = slot; L.reload = 0; L.scoped = false; L.fire = Math.max(L.fire, slot === 'knife' ? .2 : .35); L.swap = .35; L.swing = 0; L.throwT = 0;
}
// Осмотр оружия (F или двойной тап по оружию на панели)
function startInspect() { const p = me(); if (!p || !p.alive || L.reload > 0 || L.swap > 0 || L.throwT > 0 || L.swing > 0 || L.scoped) return; L.insp = 2.4; }
function startReload() {
  if (L.cur === 'knife' || L.cur === 'nade') return;
  const k = curW(), w = WEAPONS[k], a = L.ammo[L.cur === 'primary' ? 'primary' : 'pistol'];
  if (L.reload > 0 || a[0] >= w.mag || a[1] <= 0) return;
  L.reload = w.reload; L.scoped = false; SND.reloadSnd();
}

function localUpdate(dt) {
  const p = me(); if (!p) return;
  // Новый раунд или покупка — сверяемся с хостом
  if (p.sp !== L.sp) {
    L.sp = p.sp; L.x = p.x; L.z = p.z; L.yaw = p.yaw; L.pitch = 0; L.y = 0; L.vy = 0; L.vx = L.vz = 0; L.cr = false;
    L.prim = p.prim; L.sec = p.sec || 'pistol'; refill('pistol'); if (L.prim) refill('primary'); L.cur = p.ko ? 'knife' : L.prim ? 'primary' : 'pistol'; L.reload = 0; L.scoped = false; L.spec = null; L.deathInfo = '';
  }
  if (p.sp2 !== L.sp2) {
    if (L.sp2 !== -1) {
      if (p.prim && p.prim !== L.prim) { L.prim = p.prim; refill('primary'); L.cur = 'primary'; L.reload = 0; L.scoped = false; }
      if (p.sec && p.sec !== L.sec) { L.sec = p.sec; refill('pistol'); L.cur = 'pistol'; L.reload = 0; L.scoped = false; }
      if (p.ko) L.cur = 'knife';
      else if (L.cur === 'knife' && S.mode === 'gungame') L.cur = L.prim ? 'primary' : 'pistol';
    }
    L.sp2 = p.sp2;
  }
  if (p.prim !== L.prim && !p.prim) { L.prim = null; L.cur = p.ko ? 'knife' : 'pistol'; }
  if (p.ko && L.cur !== 'knife') L.cur = 'knife';
  if (!p.alive) { L.scoped = false; mouseDown = false; return; }
  // Защита: если координаты или взгляд стали не числом — вернуть последние нормальные (иначе пропадает вся картинка)
  if (![L.x, L.z, L.y, L.vx, L.vz, L.vy, L.yaw, L.pitch].every(Number.isFinite)) {
    const g = L.good || { x: p.x, z: p.z, yaw: 0, pitch: 0 };
    Object.assign(L, { x: g.x, z: g.z, y: 0, vx: 0, vz: 0, vy: 0, yaw: g.yaw, pitch: g.pitch });
  } else L.good = { x: L.x, z: L.z, yaw: L.yaw, pitch: L.pitch };
  const w = WEAPONS[curW()];
  // Движение
  const move = canMove() && locked && !paused && !p.act;
  L.use = canMove() && locked && !paused && (!!keys.KeyE || T.use);
  L.cr = move && (!!keys.KeyC || T.crouch);
  L.crH += ((L.cr ? 1 : 0) - L.crH) * Math.min(1, dt * 12);
  let fx = 0, fz = 0;
  if (move) {
    let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (T.jx || T.jy) { f = -T.jy; s = T.jx; }
    const sy = Math.sin(L.yaw), cy = Math.cos(L.yaw);
    fx = -sy * f + cy * s; fz = -cy * f - sy * s;
    const m = Math.hypot(fx, fz); if (m > 1) { fx /= m; fz /= m; }
  }
  const walk = keys.ShiftLeft || keys.ShiftRight;
  const top = (w.speed || 5) * (L.cr ? .42 : walk ? .5 : 1) * (L.scoped ? .55 : 1);
  const acc = L.y > 0 ? 8 : 40;
  L.vx += (fx * top - L.vx) * Math.min(1, acc * dt / Math.max(top, 1));
  L.vz += (fz * top - L.vz) * Math.min(1, acc * dt / Math.max(top, 1));
  if (!move) { L.vx = 0; L.vz = 0; }
  const pos = { x: L.x, z: L.z }; moveCircle(pos, L.vx * dt, L.vz * dt, RADIUS); L.x = pos.x; L.z = pos.z;
  L.vy -= 14 * dt; L.y = Math.max(0, L.y + L.vy * dt); if (L.y === 0) L.vy = 0;
  const speed = Math.hypot(L.vx, L.vz);
  L.stepT -= dt * speed;
  if (L.stepT <= 0 && L.y === 0 && !walk && !L.cr) { L.stepT = 2.2; if (speed > 3) SND.step(0, 0); }
  // Стрельба
  L.fire -= dt; L.swap = Math.max(0, (L.swap || 0) - dt);
  const slot = L.cur === 'primary' ? 'primary' : 'pistol', am = L.ammo[slot];
  if (L.reload > 0) { L.reload -= dt; if (L.reload <= 0) { const need = w.mag - am[0], take = Math.min(need, am[1]); am[0] += take; am[1] -= take; } }
  const want = w.auto ? mouseDown : L.clicked;
  if (w.melee || w.nade) specialAttack(p, w);
  else if (want && S.ph === 'live' && locked && !paused && L.fire <= 0 && L.reload <= 0 && $('buy').classList.contains('hidden')) {
    if (am[0] <= 0) { if (am[1] > 0) startReload(); else if (L.clicked) SND.beep(200, .05, .1); }
    else {
      am[0]--; L.fire = w.rate;
      let spread = (w.zoom && L.scoped ? w.scoped : w.pellets ? 0 : w.spread) + w.move * Math.min(1, speed / 4.5) + (L.y > 0 ? .12 : 0) + L.spr;
      if (L.cr) spread *= .7;
      const g = () => (Math.random() + Math.random() - 1);
      const by = L.yaw + L.recY + g() * spread, bp = L.pitch + L.recP + g() * spread;
      const ey = L.y + 1.62 - .47 * L.crH, o = [L.x, ey, L.z];
      const targets = [...S.players.values()].map(q => ({ id: q.id, team: q.team, alive: q.alive, cr: q.cr, x: q.id === myId ? q.x : (q.rx ?? q.x), z: q.id === myId ? q.z : (q.rz ?? q.z) }));
      const tmap = new Map(targets.map(t => [t.id, t]));
      const tipW = vmTip();
      let anyHit = false, anyHead = false;
      for (let i = 0; i < (w.pellets || 1); i++) {
        const ps = w.pellets ? w.spread : 0;
        const d = dirOf(by + g() * ps, bp + g() * ps);
        const r = hitscan(tmap, { id: myId, team: p.team }, o, d);
        const end = [o[0] + d[0] * r.t, o[1] + d[1] * r.t, o[2] + d[2] * r.t];
        if (DEBUG) L.lastShot = { hit: r.hit && r.hit.id, head: r.head, t: r.t, o, d, n: targets.length };
        if (role === 'client') net.send({ t: 'shot', o, d, dist: +r.t.toFixed(2), hit: r.hit ? r.hit.id : null, head: r.head, legs: r.legs, w: slot });
        else game.shotResult(game.players.get(myId), o, d, r.t, r.hit ? game.players.get(r.hit.id) : null, r.head, curW(), 1, r.legs);
        if (!w.pellets || i < 4) tracer([tipW.x, tipW.y, tipW.z], end);
        if (r.hit) { anyHit = true; anyHead = anyHead || r.head; puff(end, HITC(), .45); bloodSplat(end); } else { puff(end, 0xcbb894, w.pellets ? .18 : .3); if (!w.pellets || i < 3) bulletHole(end, d); }
        crateHits(o, end);
      }
      if (anyHit) hitMark(anyHead);
      // Эффекты
      SND.shot(w.snd, 0, 0); flash.visible = true; flash.userData.t = .045; flashLight.intensity = 6; ejectShell(w);
      L.kick = 1; L.recP += w.rec * (.8 + Math.random() * .4); L.recY += (Math.random() - .5) * w.rec * .8; L.spr = Math.min(.08, L.spr + w.rec * .3);
      if (curW() === 'sniper') L.scoped = false;
      if (am[0] === 0 && am[1] > 0) setTimeout(() => startReload(), 150);
    }
  }
  L.clicked = false; L.heavyReq = false;
  if (!mouseDown || !w.auto) { L.recP *= Math.pow(.004, dt); L.recY *= Math.pow(.004, dt); }
  L.spr *= Math.pow(.02, dt);
  // Отдаём своё состояние
  p.cr = L.cr; p.cur = L.cur;
  if (role === 'client') {
    p.x = L.x; p.z = L.z; p.yaw = L.yaw; p.pitch = L.pitch;
    L.lastSend -= dt;
    if (L.lastSend <= 0) { L.lastSend = .05; net.send({ t: 'i', x: +L.x.toFixed(2), z: +L.z.toFixed(2), yaw: +L.yaw.toFixed(3), pitch: +L.pitch.toFixed(3), cr: L.cr ? 1 : 0, cur: L.cur, nt: L.nt, mv: +speed.toFixed(1), use: L.use ? 1 : 0 }); }
  } else {
    const gp = game.players.get(myId); gp.x = L.x; gp.z = L.z; gp.yaw = L.yaw; gp.pitch = L.pitch; gp.cr = L.cr; gp.cur = L.cur === 'primary' && !gp.prim ? 'pistol' : L.cur; gp.nt = L.nt; gp.mv = speed; gp.use = L.use;
  }
}

// Нож и гранаты
function specialAttack(p, w) {
  const ready = S.ph === 'live' && locked && !paused && L.fire <= 0 && (L.swap || 0) <= 0 && $('buy').classList.contains('hidden');
  if (w.melee) {
    const heavy = !!L.heavyReq;
    if (!ready || !(mouseDown || heavy)) return;
    L.fire = heavy ? w.heavyRate : w.rate; L.swing = 1; L.swingHeavy = heavy; L.swingSide = -(L.swingSide || 1);
    const ey = L.y + 1.62 - .47 * L.crH, o = [L.x, ey, L.z];
    const tmap = new Map([...S.players.values()].map(q => [q.id, { id: q.id, team: q.team, alive: q.alive, cr: q.cr, x: q.id === myId ? q.x : (q.rx ?? q.x), z: q.id === myId ? q.z : (q.rz ?? q.z) }]));
    let r = null;
    for (const da of [0, .14, -.14, .28, -.28]) { const rr = hitscan(tmap, { id: myId, team: p.team }, o, dirOf(L.yaw + da, L.pitch), w.range); if (rr.hit) { r = rr; break; } }
    SND.knife(!!r);
    const msg = { w: 'knife', hit: r ? r.hit.id : null, head: r ? r.head : false, heavy: heavy ? 1 : 0 };
    if (role === 'client') net.send({ t: 'shot', ...msg }); else game.remoteShot(game.players.get(myId), msg);
    if (r) { hitMark(r.head); const q = tmap.get(r.hit.id); puff([q.x, r.head ? 1.6 : 1.1, q.z], HITC(), .5); bloodSplat([q.x, 1, q.z]); }
    return;
  }
  // граната: замах и бросок
  if (!ready || !L.clicked || L.throwT > 0) return;
  const type = L.nt;
  if (nadeCount(type) <= 0) { switchW(L.prevGun === 'primary' && L.prim ? 'primary' : 'pistol'); return; }
  L.throwT = 1; L.fire = 1; SND.pin();
  setTimeout(() => {
    const q = me(); if (!q || !q.alive || L.cur !== 'nade') { L.throwT = 0; return; }
    const ey = L.y + 1.62 - .47 * L.crH, d = dirOf(L.yaw, L.pitch + .12), sp = L.cr ? 11 : 16;
    const o = [L.x + d[0] * .4, ey - .1, L.z + d[2] * .4], v = [d[0] * sp + L.vx * .6, d[1] * sp + 1.5, d[2] * sp + L.vz * .6];
    if (role === 'client') net.send({ t: 'nade', type, o, v }); else game.throwNade(game.players.get(myId), type, o, v);
    setTimeout(() => { L.throwT = 0; if (L.cur === 'nade') switchW(L.prevGun === 'primary' && L.prim ? 'primary' : 'pistol'); }, 280);
  }, 230);
}

// ---------------- Хост ----------------
let snapT = 0;
function hostTick(dt) {
  if (!game) return;
  while (dt > 0) { const s = Math.min(dt, 1 / 60); if (!(role === 'solo' && paused)) game.update(s); dt -= s; }
  syncFromGame();
  const ev = game.events; game.events = [];
  for (const e of ev) handleEvent(e);
  if (net && role === 'host') {
    if (ev.length) net.broadcast({ t: 'e', ev });
    snapT -= 1 / 60;
  }
}
function syncFromGame() {
  S.ph = game.ph; S.tm = game.tm; S.rd = game.rd; S.sc = game.sc; S.cap = [game.cap.a, game.cap.b]; S.win = game.winner; S.fill = game.fill; S.diff = game.diff; S.mode = game.mode;
  const b = game.bomb; S.bomb = b ? [b.st, b.x, b.z, b.t, b.by, b.site] : null;
  for (const p of game.players.values()) { p.pr = p.prot > 0 ? 1 : 0; p.dm = p.dummy ? 1 : 0; p.stk = (p.st && p.st[game.wkeyOf(p)]) || ''; }
  S.players = game.players;
}
let snapAcc = 0;
function hostNetTick(dt) {
  snapAcc += dt;
  if (net && role === 'host' && snapAcc >= .05) { snapAcc = 0; net.broadcast(game.snapshot()); }
}
function onHostData(id, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'ping') { net.send(id, { t: 'pong', mode: game.mode, map: MAPS[game.map] ? MAPS[game.map].name : '', n: game.humans(0).length + game.humans(1).length, ph: game.ph }); return; }
  let p = game.players.get(id);
  if (m.t === 'hello') {
    if (p) return;
    const name = String(m.name || 'Игрок').replace(/[\u0000-\u001f]/g, '').slice(0, 16) || 'Игрок';
    const hu = [0, 1].map(t => game.humans(t).length);
    let team = m.team === 0 || m.team === 1 ? m.team : (hu[0] <= hu[1] ? 0 : 1);
    if (game.humans(team).length >= 5) team = 1 - team;
    p = game.addPlayer(id, name, team, false); game.setCosmetics(p, m.cos);
    if (game.ph !== 'lobby') { p.alive = false; p.sp = 1; }
    game.events.push(['msg', name + ' подключился']);
    if (MAPS[game.map] && MAPS[game.map].custom) net.send(id, mapMsg(game.map));
    net.send(id, game.snapshot());
    return;
  }
  if (!p) return;
  if (m.t === 'i') {
    if (typeof m.yaw === 'number') { p.yaw = m.yaw; p.pitch = +m.pitch || 0; }
    if (p.alive && game.ph !== 'freeze' && typeof m.x === 'number' && typeof m.z === 'number' && Number.isFinite(m.x) && Number.isFinite(m.z)) {
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (d < 3) { p.x = m.x; p.z = m.z; }
    }
    p.cr = !!m.cr; p.cur = p.ko ? 'knife' : m.cur === 'primary' && p.prim ? 'primary' : m.cur === 'knife' || m.cur === 'nade' ? m.cur : 'pistol'; p.mv = +m.mv || 0; p.use = !!m.use;
    if (NADE_TYPES.includes(m.nt)) p.nt = m.nt;
  } else if (m.t === 'nade') {
    if (NADE_TYPES.includes(m.type) && Array.isArray(m.o) && Array.isArray(m.v) && m.o.length === 3 && m.v.length === 3) game.throwNade(p, m.type, m.o.map(Number), m.v.map(Number));
  } else if (m.t === 'shot' && m.w === 'knife') {
    game.remoteShot(p, { w: 'knife', hit: typeof m.hit === 'string' ? m.hit : null, head: !!m.head, heavy: !!m.heavy });
  } else if (m.t === 'shot') {
    if (Array.isArray(m.o) && Array.isArray(m.d) && m.o.length === 3 && m.d.length === 3 && [...m.o, ...m.d, m.dist].every(Number.isFinite)) {
      game.remoteShot(p, { o: m.o, d: m.d, t: Math.min(140, Math.max(0, m.dist)), hit: m.hit, head: m.head, legs: m.legs, w: m.w });
    }
  } else if (m.t === 'buy') game.buy(p, String(m.item));
  else if (m.t === 'qc' && Number.isInteger(m.i) && m.i >= 0 && m.i < 10 && game.time - (p.qcT || -9) > 1.2) { p.qcT = game.time; game.events.push(['qc', id, m.i, +p.x.toFixed(1), +p.z.toFixed(1)]); }
  else if (m.t === 'team' && game.ph === 'lobby' && (m.team === 0 || m.team === 1) && game.humans(m.team).length < 5) p.team = m.team;
}

// ---------------- Клиент ----------------
function applySnap(s) {
  S.ph = s.ph; S.tm = s.tm; S.rd = s.rd; S.sc = s.sc; S.cap = s.cap; S.win = s.win; S.fill = s.fill; S.diff = s.diff; S.mode = MODES[s.mode] ? s.mode : 'bomb'; S.bomb = s.bomb || null;
  if (Array.isArray(s.fires)) syncFires(s.fires);
  if (s.map && s.map !== curMapId && MAPS[s.map]) { applyMap(s.map); if (!inGame) renderLobby(); }
  const seen = new Set();
  for (const a of s.pl) {
    const o = {}; SNAP_KEYS.forEach((k, i) => o[k] = a[i]);
    o.bot = !!o.bot; o.cr = !!o.cr; o.alive = !!o.alive; o.name = String(o.name).slice(0, 16); o.dummy = o.dm ? {} : null;
    seen.add(o.id);
    let p = S.players.get(o.id);
    if (!p) { p = { ...o, rx: o.x, rz: o.z, ryaw: o.yaw }; S.players.set(o.id, p); }
    if (o.id === myId) {
      const keep = { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, cr: p.cr, cur: p.cur };
      Object.assign(p, o);
      if (o.sp === L.sp) Object.assign(p, keep);
    } else Object.assign(p, o);
  }
  for (const id of [...S.players.keys()]) if (!seen.has(id)) { S.players.delete(id); dropModel(id); }
  if (inGame) return;
  if (S.ph === 'lobby') renderLobby(); else startRole('client');
}
function onClientData(m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 's') applySnap(m);
  else if (m.t === 'map') recvMap(m);
  else if (m.t === 'e' && Array.isArray(m.ev)) for (const e of m.ev) if (Array.isArray(e)) handleEvent(e);
}

// ---------------- События ----------------
const pname = id => { const p = S.players.get(id); return p ? p.name : '?'; };
const pteam = id => { const p = S.players.get(id); return p ? p.team : 0; };
function handleEvent(e) {
  const [type] = e, p = me();
  if (type === 'tr') {
    const [, sid, ox, oy, oz, ex, ey, ez, wk, hit] = e;
    if (sid === myId) return;
    tracer([ox, oy - .15, oz], [ex, ey, ez]);
    puff([ex, ey, ez], hit ? HITC() : 0xcbb894, hit ? .45 : .3);
    if (hit) bloodSplat([ex, ey, ez]); else { const D = Math.hypot(ex - ox, ey - oy, ez - oz) || 1; bulletHole([ex, ey, ez], [(ex - ox) / D, (ey - oy) / D, (ez - oz) / D]); }
    crateHits([ox, oy, oz], [ex, ey, ez]);
    const m = models.get(sid); if (m) muzzleAt(new THREE.Vector3(ox - Math.sin(L.yaw) * 0, oy - .15, oz));
    const dist = Math.hypot(ox - L.x, oz - L.z), pan = panOf(ox, oz);
    SND.shot(WEAPONS[wk] ? WEAPONS[wk].snd : 'pistol', dist, pan);
  } else if (type === 'hit') {
    const [, vid, ax, az, aid, head] = e;
    if (vid === myId) {
      $('dmg').classList.add('on'); setTimeout(() => $('dmg').classList.remove('on'), 60);
      const ang = Math.atan2(-(ax - L.x), -(az - L.z)) - L.yaw;
      const i = $('dmgdir').firstElementChild; $('dmgdir').style.transform = `rotate(${-ang}rad)`; i.style.transition = 'none'; i.style.opacity = 1; requestAnimationFrame(() => { i.style.transition = ''; i.style.opacity = 0; });
      SND.hurt(); L.recP += .03;
    }
  } else if (type === 'k') {
    const [, kid, vid, wk, head] = e;
    const d = document.createElement('div');
    if (kid === myId || vid === myId) d.className = 'me';
    d.innerHTML = `<span class="c${pteam(kid)}">${esc(pname(kid))}</span> ${esc(wShort(wk))}${head ? ' ✕ в голову' : ''} <span class="c${pteam(vid)}">${esc(pname(vid))}</span>`;
    $('feed').prepend(d); setTimeout(() => d.remove(), 6000);
    while ($('feed').children.length > 6) $('feed').lastChild.remove();
    if (kid === myId && vid !== myId && pteam(vid) !== pteam(myId) && !(S.players.get(vid) || {}).dummy) { SND.beep(1300, .07, .15, 'sine'); showSub('Убит ' + pname(vid) + (head ? ' — в голову!' : wk === 'knife' ? ' — ножом!' : ''), 1.6); addCoins(wk === 'knife' ? 20 : head ? 8 : 5, wk === 'knife' ? 'убийство ножом' : head ? 'в голову' : 'убийство'); }
    else if (kid === myId && (S.players.get(vid) || {}).dummy) SND.beep(head ? 1600 : 1200, .05, .12, 'sine');
    if (vid === myId) { L.deathInfo = kid === myId ? 'Вы погибли' : 'Вас убил ' + pname(kid) + ' (' + wShort(wk) + (head ? ', в голову' : '') + ')'; if (kid !== myId) startKillcam(kid); }
    PROG.onKill(kid === myId, vid === myId, wk, !!head, S.players.get(vid));
  } else if (type === 'rs') {
    SND.roundStart(); clearNadeFx(); clearFires(); clearDecals(); resetCrates(); const md = e[2] || S.mode;
    const goal = { bomb: p && p.team === 0 ? 'Террористы: заложите бомбу на точку A или B' : 'Спецназ: не дайте заложить бомбу', capture: p && p.team === 0 ? 'Террористы: захватите точку A или B' : 'Спецназ: удержите точки A и B', tdm: 'Бой насмерть: до ' + MODES.tdm.killsTo + ' убийств команды', duel: 'Дуэль: один на один', gungame: 'Гонка вооружений: убийство — новое оружие, финал — нож', training: 'Тренировка: 60 секунд, стреляйте по мишеням' }[md] || '';
    showCenter(MODES[md] && MODES[md].rounds ? 'Раунд ' + e[1] : MODES[md] ? MODES[md].name : '', goal, 3); if (canBuyNow()) $('buyhint').textContent = 'B — магазин';
  }
  else if (type === 'nt') { const [, id, nt, x, y, z, vx, vy, vz, owner] = e; spawnNadeFx(id, nt, x, y, z, vx, vy, vz); if (owner !== myId) { const d = Math.hypot(x - L.x, z - L.z); if (d < 14) SND.pin(); } }
  else if (type === 'nb') { const [, id, nt, x, y, z] = e; nadeBoom(id, nt, x, y, z); }
  else if (type === 'sl') { if (e[1] !== myId) { const q = S.players.get(e[1]); if (q && Math.hypot((q.rx ?? q.x) - L.x, (q.rz ?? q.z) - L.z) < 12) SND.knife(false); } }
  else if (type === 'go') { showCenter('Вперёд!', '', 1.2); }
  else if (type === 'end') { const [, win, why] = e; SND.roundEnd(p && p.team === win); showCenter((S.mode === 'duel' ? (p && p.team === win ? 'Вы выиграли раунд' : 'Раунд проигран') : (win === 0 ? 'Террористы побеждают' : 'Спецназ побеждает') + ' в раунде'), why, 4); closeBuy(); if (p && p.team === win) addCoins(20, 'победа в раунде'); PROG.onRound(p && p.team === win); }
  else if (type === 'over') { onOver(e); }
  else if (type === 'bomb') onBombEvent(e);
  else if (type === 'fx') removeFire(e[1]);
  else if (type === 'dc') { const [, x, z, wk, n] = e; const d = Math.hypot(x - L.x, z - L.z); for (let i = 0; i < n; i++) setTimeout(() => SND.shot(WEAPONS[wk] ? WEAPONS[wk].snd : 'pistol', d, panOf(x, z)), i * 110); }
  else if (type === 'gg') { const [, id, lv] = e; if (id === myId) { const w = GG_LADDER[lv]; showSub('Уровень ' + (lv + 1) + '/' + GG_LADDER.length + ': ' + (w === 'knife' ? 'НОЖ — финал!' : WEAPONS[w].name), 2); SND.beep(1200, .08, .15, 'triangle'); } else if (GG_LADDER[lv] === 'knife') showSub(pname(id) + ' на последнем уровне — с ножом!', 2); }
  else if (type === 'qc') onQuickChat(e);
  else if (type === 'msg') { showSub(e[1], 2.5); }
}
const wShort = k => (WEAPONS[k] ? WEAPONS[k].short : k === 'bomb' ? 'Бомба' : k);
function panOf(x, z) { const a = Math.atan2(-(x - L.x), -(z - L.z)) - L.yaw; return -Math.sin(a); }
let hitT = 0; function hitMark(head) { const h = $('hitm'); h.className = ''; void h.offsetWidth; h.className = 'on' + (head ? ' head' : ''); hitT = head ? .32 : .2; SND.hitTick(head); }
let centerT = 0; function showCenter(t, s, sec = 2) { $('center').innerHTML = esc(t) + (s ? '<small>' + esc(s) + '</small>' : ''); centerT = sec; }
let subT = 0; function showSub(t, sec = 2) { $('sub').textContent = t; $('sub').classList.remove('hidden'); subT = sec; }

// ---------------- Гранаты: полёт, взрыв, дым, ослепление ----------------
const nadeVis = new Map(), smokeFx = [], boomFx = [];
const smokeMat = new THREE.SpriteMaterial({ map: puffTex, color: 0xb9bcc0, transparent: true, depthWrite: false, opacity: 0 });
let flashT = 0, flashMax = 1;
function spawnNadeFx(id, type, x, y, z, vx, vy, vz) {
  const mesh = MDL.buildNade(type); mesh.scale.setScalar(1.7); mesh.position.set(x, y, z); scene.add(mesh);
  nadeVis.set(id, { n: { x, y, z, vx, vy, vz, b: 0 }, mesh });
}
function clearNadeFx() {
  for (const v of nadeVis.values()) scene.remove(v.mesh); nadeVis.clear();
  for (const s of smokeFx) scene.remove(s.g); smokeFx.length = 0;
}
function nadeBoom(id, type, x, y, z) {
  const v = nadeVis.get(id); if (v) { scene.remove(v.mesh); nadeVis.delete(id); }
  const d = Math.hypot(x - L.x, y - (L.y + 1.6), z - L.z), pan = panOf(x, z);
  if (type === 'he') {
    SND.explode(d, pan);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x, y + .5, z); s.scale.set(7, 7, 1); scene.add(s);
    const light = new THREE.PointLight(0xffa040, 60, 18, 2); light.position.set(x, y + 1, z); scene.add(light);
    boomFx.push({ o: s, l: light, t: .25 });
    for (let i = 0; i < 12; i++) puff([x + (Math.random() - .5) * 2.5, y + .3 + Math.random() * 2, z + (Math.random() - .5) * 2.5], i % 3 ? 0x3a3530 : 0xd07a30, 1.6 + Math.random() * 1.6);
    if (d < 20) L.shake = Math.max(L.shake, 1.2 * (1 - d / 20));
  } else if (type === 'flash') {
    SND.bang(d, pan);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x, y + .2, z); s.scale.set(5, 5, 1); scene.add(s);
    boomFx.push({ o: s, t: .15 });
    const p = me();
    if (p && p.alive && d < 30) {
      const ey = L.y + 1.62 - .47 * L.crH, dx = x - L.x, dy = y - ey, dz = z - L.z, D = Math.hypot(dx, dy, dz) || .01;
      if (rayWorld(L.x, ey, L.z, dx / D, dy / D, dz / D, D) >= D - .3) {
        const f = dirOf(L.yaw, L.pitch), dot = (f[0] * dx + f[1] * dy + f[2] * dz) / D;
        const k = (dot > .5 ? 1 : dot > 0 ? .55 : .15) * Math.min(1, 1.25 - D / 30);
        if (k > .05) { flashT = Math.max(flashT, 4.2 * k); flashMax = flashT; SND.ring(flashT); }
      }
    }
  } else if (type === 'smoke') {
    SND.hiss(d, pan);
    const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
    for (let i = 0; i < 30; i++) {
      const sp = new THREE.Sprite(smokeMat.clone()); const a = Math.random() * 7, r = Math.random() * 2.6;
      sp.position.set(Math.cos(a) * r, .5 + Math.random() * 2.4, Math.sin(a) * r); sp.userData.s = 3 + Math.random() * 2.5; sp.scale.setScalar(.5); g.add(sp);
    }
    smokeFx.push({ g, t: 0 });
  } else if (type === 'molly') { SND.glass(d, pan); SND.fireBurst(d, pan); addFire(id, x, z, FIRE_TIME); }
  else if (type === 'decoy') SND.clink(d, pan);
}
// ---------------- Огонь от коктейля Молотова ----------------
const fires = new Map();
const fireTex = tex(64, 64, g => { const gr = g.createRadialGradient(32, 40, 0, 32, 36, 30); gr.addColorStop(0, 'rgba(255,240,170,1)'); gr.addColorStop(.35, 'rgba(255,150,40,.95)'); gr.addColorStop(.7, 'rgba(220,60,10,.6)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
const fireMat = new THREE.SpriteMaterial({ map: fireTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
function addFire(id, x, z, t) {
  if (fires.has(id)) return;
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  for (let i = 0; i < 26; i++) { const sp = new THREE.Sprite(fireMat.clone()); const a = Math.random() * 7, r = Math.sqrt(Math.random()) * FIRE_R; sp.position.set(Math.cos(a) * r, .3, Math.sin(a) * r); sp.userData = { s: .6 + Math.random() * .9, ph: Math.random() * 6 }; g.add(sp); }
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(FIRE_R, 20), new THREE.MeshBasicMaterial({ color: 0x1a1410, transparent: true, opacity: .55, depthWrite: false }));
  scorch.rotation.x = -Math.PI / 2; scorch.position.y = .02; g.add(scorch);
  const light = new THREE.PointLight(0xff8a30, 14, 9, 2); light.position.y = 1; g.add(light);
  fires.set(id, { g, t, light, snd: 0 });
}
function removeFire(id) { const f = fires.get(id); if (f) { scene.remove(f.g); fires.delete(id); SND.hiss(Math.hypot(f.g.position.x - L.x, f.g.position.z - L.z), 0); } }
function clearFires() { for (const id of [...fires.keys()]) { const f = fires.get(id); scene.remove(f.g); fires.delete(id); } }
function syncFires(list) { const ids = new Set(list.map(f => f[0])); for (const f of list) if (!fires.has(f[0])) addFire(f[0], f[1], f[2], f[3]); for (const id of [...fires.keys()]) if (!ids.has(id) && fires.get(id).t < FIRE_TIME - 1) { scene.remove(fires.get(id).g); fires.delete(id); } }
function updateFires(dt) {
  const now = performance.now() / 1000;
  for (const [id, f] of fires) {
    f.t -= dt; if (f.t <= 0) { scene.remove(f.g); fires.delete(id); continue; }
    const k = Math.min(1, f.t / 1.2);
    f.g.children.forEach(sp => { if (!sp.isSprite) return; const u = sp.userData, fl = .7 + .3 * Math.sin(now * 9 + u.ph); sp.scale.set(u.s * fl * k, u.s * 1.7 * fl * k, 1); sp.position.y = .35 + .25 * fl; });
    f.light.intensity = (10 + Math.random() * 8) * k;
    f.snd -= dt; if (f.snd <= 0) { f.snd = 1.1; const d = Math.hypot(f.g.position.x - L.x, f.g.position.z - L.z); if (d < 25) SND.fireBurst(d, panOf(f.g.position.x, f.g.position.z)); }
  }
}

// ---------------- Бомба: модель в мире, сигналы, события ----------------
const bombMesh = MDL.buildBomb(); bombMesh.scale.setScalar(1.6); bombMesh.visible = false; scene.add(bombMesh);
const bombLight = new THREE.PointLight(0xff2a1a, 0, 5, 2); bombMesh.add(bombLight); bombLight.position.set(.1, .25, 0);
let bombBlink = 0;
function updateBombFx(dt) {
  const b = S.bomb, p = me();
  if (!b || !(b[0] === 'dropped' || b[0] === 'planted' || b[0] === 'carried')) { bombMesh.visible = false; return; }
  let x = b[1], z = b[2], y = 0;
  if (b[0] === 'carried') {
    const c = S.players.get(b[4]);
    if (!c || !c.alive || c.id === myId) { bombMesh.visible = false; return; }
    const yw = c.ryaw ?? c.yaw; x = (c.rx ?? c.x) + Math.sin(yw) * .26; z = (c.rz ?? c.z) + Math.cos(yw) * .26; y = (c.cr ? .75 : 1.12);
    bombMesh.rotation.set(Math.PI / 2, yw, 0); bombMesh.scale.setScalar(1.2);
  } else { bombMesh.rotation.set(0, b[0] === 'planted' ? 0.4 : 1.1, 0); bombMesh.scale.setScalar(1.6); }
  bombMesh.position.set(x, y, z); bombMesh.visible = true;
  if (b[0] === 'planted') {
    const left = Math.max(0, S.tm), per = left > 20 ? 1 : left > 10 ? .6 : left > 5 ? .35 : .18;
    bombBlink -= dt;
    if (bombBlink <= 0) { bombBlink = per; bombLight.intensity = Math.min(6, Math.max(.6, Math.hypot(x - L.x, z - L.z) * 2.2));   // вблизи слабее, чтобы не заливать экран красным
      bombMesh.userData.led.material.color.setHex(0xff2a1a); SND.bombBeep(Math.hypot(x - L.x, z - L.z)); }
    else if (bombBlink < per - .08) { bombLight.intensity = 0; bombMesh.userData.led.material.color.setHex(0x401010); }
  } else bombLight.intensity = 0;
}
function onBombEvent(e) {
  const [, kind, id] = e, p = me(), mine = id === myId;
  if (kind === 'plant') { const site = (e[5] || '').toUpperCase(); showCenter('Бомба заложена', 'Точка ' + site + (p && p.team === 1 ? ' — обезвредьте её!' : ' — защищайте её'), 3); SND.radio(); if (mine) { addCoins(10, 'бомба заложена'); PROG.onBomb('plant'); } }
  else if (kind === 'defuse') { if (mine) { addCoins(15, 'бомба обезврежена'); PROG.onBomb('defuse'); } }
  else if (kind === 'boom') { const [, , , x, z] = e; const d = Math.hypot(x - L.x, z - L.z); SND.bigBoom(d, panOf(x, z)); L.shake = Math.max(L.shake, 2 * Math.max(.2, 1 - d / 60));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x, 2, z); s.scale.set(30, 30, 1); scene.add(s);
    const light = new THREE.PointLight(0xffa040, 400, 60, 2); light.position.set(x, 4, z); scene.add(light); boomFx.push({ o: s, l: light, t: .6 });
    for (let i = 0; i < 30; i++) puff([x + (Math.random() - .5) * 12, 1 + Math.random() * 8, z + (Math.random() - .5) * 12], i % 3 ? 0x3a3530 : 0xd07a30, 4 + Math.random() * 4); }
  else if (kind === 'drop' && p && p.team === 0) showSub('Бомба упала!' + (mine ? '' : ' Подберите её'), 2);
  else if (kind === 'pick' && p && p.team === 0) showSub(mine ? 'Вы подобрали бомбу' : pname(id) + ' подобрал бомбу', 1.6);
  else if (kind === 'defstart' && p && p.team === 0) showSub('Спецназ обезвреживает бомбу!', 1.6);
}

// ---------------- Камера после смерти: кто и откуда убил ----------------
let killcam = null;
function startKillcam(kid) { const k = S.players.get(kid); if (!k) return; killcam = { id: kid, t: 2.8, x: L.x, z: L.z, y: L.y + 1.62 - .47 * L.crH }; $('kcam').classList.remove('hidden'); $('kcam').innerHTML = `<b>Вас убил ${esc(k.name)}</b><span>здоровье: ${Math.max(0, Math.ceil(k.hp))} · броня: ${Math.ceil(k.ar)}</span>`; }

// ---------------- Быстрые команды (радио) ----------------
const QC = ['Вперёд!', 'Иду на A', 'Иду на B', 'Нужна помощь!', 'Враг замечен!', 'Держим позицию', 'Прикройте меня', 'Отходим!', 'Принято', 'Бомба у меня'];
function sendQC(i) {
  if (!inGame || !me()) return; $('qcmenu').classList.add('hidden');
  if (role === 'client') net.send({ t: 'qc', i }); else { const m = me(); game.events.push(['qc', myId, i, +L.x.toFixed(1), +L.z.toFixed(1)]); }
}
const pings = [];
function onQuickChat(e) {
  const [, id, i, x, z] = e, q = S.players.get(id), p = me();
  if (!q || !p || q.team !== p.team || !QC[i]) return;
  const d = document.createElement('div'); d.className = 'qc'; d.innerHTML = `<span class="c${q.team}">${esc(q.name)}</span> (радио): ${esc(QC[i])}`;
  $('feed').prepend(d); setTimeout(() => d.remove(), 6000); SND.radio();
  if (typeof x === 'number') pings.push({ x, z, t: 3 });
}
function updateNadeFx(dt) {
  for (const v of nadeVis.values()) { stepNade(v.n, dt); v.mesh.position.set(v.n.x, v.n.y, v.n.z); v.mesh.rotation.x += dt * 8 * Math.min(1, Math.hypot(v.n.vx, v.n.vz) / 4); if (v.n.b) { v.n.b = 0; SND.clink(Math.hypot(v.n.x - L.x, v.n.z - L.z), panOf(v.n.x, v.n.z)); } }
  for (let i = smokeFx.length - 1; i >= 0; i--) {
    const s = smokeFx[i]; s.t += dt;
    const grow = Math.min(1, s.t / 1.3), fade = Math.min(1, Math.max(0, (SMOKE_TIME - s.t) / 2.5));
    s.g.children.forEach((sp, j) => { sp.scale.setScalar(sp.userData.s * (.3 + .7 * grow)); sp.material.opacity = .93 * grow * fade; sp.position.y += Math.sin(s.t * .5 + j) * dt * .05; });
    if (s.t > SMOKE_TIME) { scene.remove(s.g); smokeFx.splice(i, 1); }
  }
  for (let i = boomFx.length - 1; i >= 0; i--) { const b = boomFx[i]; b.t -= dt; b.o.material.opacity = Math.max(0, b.t * 4); if (b.l) b.l.intensity = Math.max(0, b.t * 240); if (b.t <= 0) { scene.remove(b.o); if (b.l) scene.remove(b.l); boomFx.splice(i, 1); } }
  if (flashT > 0) { flashT = Math.max(0, flashT - dt); $('flashov').style.opacity = Math.min(1, flashT / Math.max(.6, flashMax * .45)); } else if ($('flashov').style.opacity !== '0') $('flashov').style.opacity = 0;
  if (coinT > 0) { coinT -= dt; if (coinT <= 0) $('coinpop').classList.add('hidden'); }
}

// ---------------- Панель оружия (как в мобильных шутерах: тап по иконке) ----------------
const ICON = {
  pistol: 'M6 6h34v7H20l-3 13H8l3-13H6z', smg: 'M2 7h44v7H30v10h-6V14h-7l-3 10H8l3-10H2z',
  rifle: 'M0 9h12l3-3h33v4h14v3H48v3H34l-3 8h-6l2-8h-6l-5 9h-6l4-9H0z', sniper: 'M0 10h14l4-3h20V3h12v4h14v3H40v4H28l-3 9h-6l2-9h-7l-6 4H0z',
  shotgun: 'M0 10h10l4-3h48v3H36v3H22l-5 9h-7l4-9H0z', lmg: 'M0 9h12l3-3h33v4h16v3H48v3H40v7h-9v-7h-3l-3 8h-6l2-8H0z',
  knife: 'M2 11h18l3-3h26l13 5-13 4H23l-3-3H2z', nade: 'M24 4h8v4h-8zM28 8a10 10 0 1 1-0.1 0z',
};
const iconKind = wk => { if (wk === 'knife') return 'knife'; if (WEAPONS[wk] && WEAPONS[wk].nade) return 'nade'; const m = MODEL_OF[wk]; return ['glock', 'beretta', 'fiveseven', 'deagle'].includes(m) ? 'pistol' : ['uzi', 'mp5', 'aksu', 'p90'].includes(m) ? 'smg' : ['svd', 'sv98'].includes(m) ? 'sniper' : ['pump', 'saiga'].includes(m) ? 'shotgun' : m === 'pkm' ? 'lmg' : 'rifle'; };
const svgIcon = wk => `<svg viewBox="0 0 64 28"><path d="${ICON[iconKind(wk)]}"/></svg>`;
function renderSlots() {
  const p = me(); if (!p) return;
  const items = [['primary', L.prim], ['pistol', L.sec || 'pistol'], ['knife', 'knife']].filter(x => x[1]);
  const html = items.map(([slot, wk], i) => {
    const W = WEAPONS[wk], am = slot === 'knife' ? '' : L.cur === slot && L.reload > 0 ? 'перезарядка' : (L.ammo[slot] ? L.ammo[slot][0] + '/' + L.ammo[slot][1] : '');
    return `<div class="ws${L.cur === slot ? ' on' : ''}" data-a="slot:${slot}"><i>${i + 1}</i>${svgIcon(wk)}<b>${slot === 'knife' ? KNIVES[inv.knife].name : W.short}</b><small>${am}</small></div>`;
  }).join('');
  const nades = NADE_TYPES.map(t => [t, nadeCount(t)]).filter(x => x[1] > 0);
  const cnt = nades.reduce((a, x) => a + x[1], 0), nOn = L.cur === 'nade';
  // Гранаты — отдельная кнопка; в режиме гранаты над ней всплывают типы
  const chips = nOn && nades.length > 1 ? `<div class="nchips">${nades.map(([t, c]) => `<div class="nchip${L.nt === t ? ' on' : ''}" data-a="nt:${t}">${WEAPONS[t].short}<em>${c}</em></div>`).join('')}</div>` : '';
  const nh = `<div class="ws nd${nOn ? ' on' : ''}${cnt ? '' : ' empty'}" data-a="nade"><i>4</i>${svgIcon('he')}<b>${nOn ? WEAPONS[L.nt].short : 'Гранаты'}</b><small>${cnt ? cnt + ' шт.' : 'нет'}</small>${chips}</div>`;
  const key = html + nh;
  if (renderSlots.last !== key) {
    renderSlots.last = key;
    $('wslots').innerHTML = `<div class="wrow">${html}</div>${nh}`;
    if (TOUCH) {
      $('tSlots').innerHTML = `<div class="car">${html}</div>`; carSet(0, true);
      $('tNade').innerHTML = `${svgIcon('he')}<span>${nOn ? WEAPONS[L.nt].short : 'Гранаты'}</span>${cnt ? `<em>${cnt}</em>` : ''}${chips}`;
      $('tNade').classList.toggle('lit', nOn); $('tNade').classList.toggle('empty', !cnt);
    }
  }
}
// Карусель оружия на телефоне: текущее — по центру, свайп влево/вправо — соседнее
function slotList() { return ['primary', 'pistol', 'knife'].filter(x => x !== 'primary' || L.prim); }
function carSet(dx, snap) {
  const car = $('tSlots').querySelector('.car'); if (!car) return;
  const sz = ctrlSize('slots'), step = sz * 1.75 + sz * .12, list = slotList(), i = Math.max(0, list.indexOf(L.cur));
  car.style.transition = snap ? 'transform .22s ease-out' : 'none';
  const ci = L.cur === 'nade' ? -9 : i;
  [...car.children].forEach((el, j) => { const far = ci >= 0 && Math.abs(j - ci) > 1; el.style.opacity = far ? '0' : ''; el.style.pointerEvents = far ? 'none' : ''; });
  car.style.transform = `translateX(${((list.length - 1) / 2 - (L.cur === 'nade' ? (list.length - 1) / 2 : i)) * step + dx}px)`;
}
function swipeSlot(dir) {
  const list = slotList(); if (list.length < 2) return;
  let i = list.indexOf(L.cur); if (i < 0) i = dir > 0 ? -1 : list.length;
  i = Math.max(0, Math.min(list.length - 1, i + dir));
  if (list[i] !== L.cur) switchW(list[i]);
}
$('wslots').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) touchAct(b.dataset.a); });

// ---------------- Магазин ----------------
function canBuyNow() {
  const p = me(), M = MD(); if (!p || !p.alive || S.mode === 'gungame') return false;
  if (M.free) return true;
  return S.ph === 'freeze' || (S.ph === 'live' && (M.roundTime || ROUND_TIME) - S.tm < BUY_TIME && !(S.bomb && S.bomb[0] === 'planted'));
}
const priceOf = k => MD().free ? 0 : GEAR[k] ? GEAR[k].price : WEAPONS[k].price;
function toggleBuy() { if (!$('buy').classList.contains('hidden')) return closeBuy(); renderBuy.last = ''; if (!canBuyNow()) { showSub(S.mode === 'gungame' ? 'В гонке вооружений оружие выдаётся за убийства' : 'Покупка доступна только в начале раунда', 1.5); return; } $('buy').classList.remove('hidden'); renderBuy(); if (!DEBUG && !TOUCH) document.exitPointerLock(); }
function closeBuy() { if ($('buy').classList.contains('hidden')) return; $('buy').classList.add('hidden'); if (inGame) requestLock(); }
function doBuy(item) {
  if (!canBuyNow()) return;
  if (role === 'client') net.send({ t: 'buy', item }); else game.buy(game.players.get(myId), item);
  SND.beep(700, .05, .1, 'triangle'); setTimeout(renderBuy, 120);
}
function renderBuy() {
  const p = me(); if (!p) return;
  const INFO = { molly: 'Огонь на земле 7 секунд, гасится дымом', decoy: 'Звуки стрельбы 12 секунд — сбивает противника с толку', he: 'До 98 урона в радиусе 7 м, не сквозь стены', flash: 'Ослепляет всех, кто смотрит на вспышку (до 2 шт.)', smoke: 'Завеса на 16 секунд — через неё не видно', smg: 'Быстрый, дешёвый, мало отдачи', uzi: 'Самый дешёвый автомат, сильно сыпет', aks74u: 'Укороченный автомат, бьёт сильнее ПП', p90: 'Магазин на 50, пробивает броню', shotgun: 'Помповый: вблизи убивает, издалека слабый', saiga: 'Самозарядный дробовик, стреляет быстро', g36: 'Дешёвая и точная винтовка', vihr: 'Точная винтовка, отдача меньше, чем у АК', rifle: 'Мощный автомат: в голову — насмерть даже в броне', scar: 'Тяжёлая винтовка: урон 40, магазин 20', dmr: 'Самозарядная снайперская, приближение (ПКМ)', lmg: '100 патронов, но бегаешь медленнее', sniper: 'Оптика (ПКМ): голова или тело — насмерть', kobra: 'Самый мощный пистолет', beretta: 'Дешёвый пистолет на 15 патронов', fiveseven: 'Пистолет на 20 патронов, пробивает броню' };
  const free = MD().free;
  const item = k => {
    const G = GEAR[k], W = WEAPONS[k];
    if (G && G.team !== undefined && (G.team !== p.team || S.mode !== 'bomb')) return '';
    let price = priceOf(k); if (k === 'helmet' && p.ar >= 100 && !free) price = 350;
    const name = G ? G.name : W.name;
    const owned = k === 'armor' ? p.ar >= 100 : k === 'helmet' ? p.ar >= 100 && p.hm : k === 'kit' ? p.kit : W.nade ? (p[NADE_KEY[k]] || 0) >= W.max : (W.slot === 'pistol' ? p.sec === k : p.prim === k);
    const info = G ? G.info : W.nade ? `${INFO[k]} · есть: ${p[NADE_KEY[k]] || 0}` : `${INFO[k] || ''} · урон ${W.pellets ? W.pellets + '×' : ''}${W.dmg}, магазин ${W.mag}`;
    return `<button class="item" data-k="${k}" ${owned || p.money < price ? 'disabled' : ''}><span>${name}<small>${owned ? 'Уже есть' : info}</small></span><b>${free ? 'бесплатно' : '$' + price}</b></button>`;
  };
  const html = BUY_GROUPS.map(([t, ks]) => { const items = ks.map(item).join(''); return items ? `<section><h4>${t}</h4>${items}</section>` : ''; }).join('');
  if (html !== renderBuy.last) { $('buylist').innerHTML = html; renderBuy.last = html; }   // не пересоздаём кнопки зря, иначе клик срывается
  $('buytime').textContent = free ? '· в этом режиме всё бесплатно' : '· у вас $' + p.money;
}
$('buylist').addEventListener('click', e => { const b = e.target.closest('.item'); if (b && !b.disabled) doBuy(b.dataset.k); });

// ---------------- HUD ----------------
const radarCtx = $('radar').getContext('2d');
const radarBg = document.createElement('canvas'); radarBg.width = radarBg.height = 360;
function drawRadarBg() {
  const g = radarBg.getContext('2d'), s = 360 / GW; g.clearRect(0, 0, 360, 360);
  g.fillStyle = 'rgba(40,32,22,.6)'; g.fillRect(0, 0, 360, 360);
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) {
    const c = MAP[z][x];
    g.fillStyle = c === '#' ? '#c9ab7e' : c === 'H' ? '#6f9384' : c === 'c' ? '#9b7448' : c === 'a' || c === 'b' ? 'rgba(220,90,50,.35)' : 'rgba(0,0,0,0)';
    g.fillRect(x * s, z * s, s + .5, s + .5);
  }
  g.fillStyle = '#ffd9c8'; g.font = 'bold 34px Russo One, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const k of ['a', 'b']) g.fillText(k.toUpperCase(), SITE_CENTER[k].x / CS * s, SITE_CENTER[k].z / CS * s);
}
const spotted = new Map(); let spotT = 0;
function updateSpotted(dt) {
  spotT -= dt; if (spotT > 0) return; spotT = .2;
  const p = me(); if (!p) return;
  const eyes = [...S.players.values()].filter(q => q.alive && q.team === p.team);
  for (const e of S.players.values()) {
    if (!e.alive || e.team === p.team) continue;
    const ex = e.rx ?? e.x, ez = e.rz ?? e.z;
    for (const q of eyes) {
      const qx = q.id === myId ? L.x : (q.rx ?? q.x), qz = q.id === myId ? L.z : (q.rz ?? q.z);
      const dx = ex - qx, dz = ez - qz, dy = 1.3 - 1.6, D = Math.hypot(dx, dy, dz);
      if (D < 80 && rayWorld(qx, 1.6, qz, dx / D, dy / D, dz / D, D) >= D - .1) { spotted.set(e.id, performance.now()); break; }
    }
  }
}
function drawRadar() {
  const g = radarCtx, s = 360 / (GW * CS), p = me(); if (!p) return;
  g.clearRect(0, 0, 360, 360); g.drawImage(radarBg, 0, 0);
  const now = performance.now();
  for (const q of S.players.values()) {
    if (!q.alive) continue;
    const ally = q.team === p.team; if (!ally && !(now - (spotted.get(q.id) || -1e9) < 1500)) continue;
    const x = (q.id === myId ? L.x : q.rx ?? q.x) * s, z = (q.id === myId ? L.z : q.rz ?? q.z) * s;
    g.fillStyle = q.id === myId ? '#fff' : ally ? (q.team === 0 ? '#ff9a6a' : '#7fb2ff') : '#ff3b30';
    g.beginPath(); g.arc(x, z, q.id === myId ? 8 : 7, 0, 7); g.fill();
    if (q.id === myId || ally) { const yw = q.id === myId ? L.yaw : q.yaw; g.strokeStyle = g.fillStyle; g.lineWidth = 3; g.beginPath(); g.moveTo(x, z); g.lineTo(x - Math.sin(yw) * 18, z - Math.cos(yw) * 18); g.stroke(); }
  }
  const b = S.bomb;
  if (b && (b[0] === 'planted' || (p.team === 0 && (b[0] === 'dropped' || b[0] === 'carried')))) {
    let bx = b[1], bz = b[2]; if (b[0] === 'carried') { const c = S.players.get(b[4]); if (c) { bx = c.id === myId ? L.x : c.rx ?? c.x; bz = c.id === myId ? L.z : c.rz ?? c.z; } }
    const on = b[0] !== 'planted' || (now / 300 | 0) % 2;
    if (on) { g.fillStyle = b[0] === 'planted' ? '#ff3b30' : '#ffcf4a'; g.fillRect(bx * s - 8, bz * s - 6, 16, 12); g.fillStyle = '#222'; g.fillRect(bx * s - 4, bz * s - 3, 8, 3); }
  }
  for (let i = pings.length - 1; i >= 0; i--) { const pg = pings[i]; pg.t -= 1 / 60; if (pg.t <= 0) { pings.splice(i, 1); continue; } g.strokeStyle = 'rgba(255,207,74,' + Math.min(1, pg.t) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(pg.x * s, pg.z * s, 10 + (3 - pg.t) * 6, 0, 7); g.stroke(); }
}
let hudT = 0;
function updateHud(dt) {
  const p = me(); if (!p) return;
  hitT -= dt; if (hitT <= 0 && $('hitm').classList.contains('on')) $('hitm').classList.remove('on');
  if (centerT > 0) { centerT -= dt; if (centerT <= 0) $('center').innerHTML = ''; }
  if (subT > 0) { subT -= dt; if (subT <= 0) $('sub').classList.add('hidden'); }
  // Прицел
  const w = WEAPONS[curW()], speed = Math.hypot(L.vx, L.vz);
  const gap = 4 + (w.spread + w.move * Math.min(1, speed / 4.5) + L.spr + (L.y > 0 ? .12 : 0)) * 600 * (L.cr ? .7 : 1);
  $('xl').style.left = (-gap - 9) + 'px'; $('xr').style.left = gap + 'px'; $('xt').style.top = (-gap - 9) + 'px'; $('xb').style.top = gap + 'px';
  $('xh').style.display = (L.scoped || !p.alive || curW() === 'sniper' && !L.scoped && false) ? 'none' : '';
  $('scope').classList.toggle('hidden', !L.scoped);
  hudT -= dt; if (hudT > 0) return; hudT = .1;
  $('sc0').textContent = S.sc[0]; $('sc1').textContent = S.sc[1];
  const t = Math.max(0, Math.ceil(S.tm)); $('clock').textContent = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  const planted = S.bomb && S.bomb[0] === 'planted';
  $('clock').classList.toggle('bomb', !!planted);
  $('phase').textContent = planted ? 'Бомба на ' + (S.bomb[5] || '').toUpperCase() : !MD().rounds ? MD().short : { freeze: 'Закупка', live: 'Раунд ' + S.rd, end: 'Конец раунда', over: 'Матч окончен', lobby: 'Лобби' }[S.ph] || '';
  $('caps').innerHTML = S.mode !== 'capture' ? '' : ['a', 'b'].map((s, i) => S.cap[i] > .01 ? `<div class="cap">Захват ${s.toUpperCase()}<i><b style="width:${Math.min(100, S.cap[i] * 100)}%"></b></i></div>` : '').join('');
  updateModeHud(p);
  $('hp').textContent = Math.max(0, Math.ceil(p.hp)); $('ar').textContent = Math.ceil(p.ar);
  $('hp').style.color = p.hp < 30 ? 'var(--bad)' : '';
  $('money').textContent = '$' + p.money;
  const slot = L.cur === 'primary' && L.prim ? 'primary' : 'pistol', W = WEAPONS[curW()];
  $('wname').textContent = (W.melee ? KNIVES[inv.knife].name : W.name) + (L.reload > 0 ? ' · перезарядка' : '');
  $('ammo').textContent = W.melee ? 'ЛКМ / ПКМ' : W.nade ? nadeCount(curW()) + ' шт.' : L.ammo[slot][0] + ' / ' + L.ammo[slot][1];
  renderSlots();
  $('buyhint').textContent = canBuyNow() && p.alive ? (MD().free ? 'B — магазин' : 'B — магазин (' + Math.ceil(S.ph === 'freeze' ? BUY_TIME : BUY_TIME - ((MD().roundTime || ROUND_TIME) - S.tm)) + ' с)') : '';
  if (!$('buy').classList.contains('hidden')) { if (!canBuyNow()) closeBuy(); else renderBuy(); }
  if (!p.alive && S.ph !== 'over') {
    const sp = L.spec && S.players.get(L.spec);
    $('sub').classList.remove('hidden'); subT = .3;
    $('sub').textContent = MD().respawn ? (L.deathInfo ? L.deathInfo + ' · ' : '') + 'возрождение через ' + Math.max(1, p.resp || 1) + ' с' : (L.deathInfo || 'Вы выбыли до конца раунда') + (sp && !killcam ? ' · наблюдение: ' + sp.name + ' (ЛКМ — следующий)' : '');
  }
  if (!$('board').classList.contains('hidden')) renderBoard();
}
// Подсказки режима: бомба, уровень гонки, счёт тренировки
function updateModeHud(p) {
  let h = '', act = 0, actT = '';
  const b = S.bomb;
  if (S.mode === 'bomb' && b && p.alive) {
    if (p.bomb) h = siteOf(L.x, L.z) ? 'Вы на точке — удерживайте ' + (TOUCH ? 'кнопку «Бомба»' : 'E') + ', чтобы заложить' : 'Бомба у вас — несите её на точку A или B';
    else if (b[0] === 'planted' && p.team === 1) h = Math.hypot(b[1] - L.x, b[2] - L.z) < 1.7 ? 'Удерживайте ' + (TOUCH ? 'кнопку «Бомба»' : 'E') + ', чтобы обезвредить' + (p.kit ? ' (набор сапёра: 5 с)' : ' (10 с)') : 'Бомба заложена — найдите и обезвредьте её';
    else if (b[0] === 'dropped' && p.team === 0) h = 'Бомба лежит на земле — подберите её';
  }
  if (p.act) { act = p.actP; actT = p.act === 1 ? 'Закладка бомбы' : 'Обезвреживание'; }
  if (S.mode === 'gungame') { const w = GG_LADDER[p.gg || 0], nx = GG_LADDER[(p.gg || 0) + 1]; h = 'Уровень ' + ((p.gg || 0) + 1) + '/' + GG_LADDER.length + ': ' + (w === 'knife' ? 'нож' : WEAPONS[w].name) + (nx ? ' · дальше: ' + (nx === 'knife' ? 'нож' : WEAPONS[nx].short) : ' · убейте ножом, чтобы победить'); }
  if (S.mode === 'training' && game) { const st = game.stat, acc = st.shots ? Math.round(st.hits / st.shots * 100) : 0; h = 'Попаданий: ' + st.hits + ' · в голову: ' + st.heads + ' · точность: ' + acc + '%'; }
  if (S.mode === 'tdm') h = 'До ' + MODES.tdm.killsTo + ' убийств: ' + TEAM_NAMES[0] + ' ' + S.sc[0] + ' — ' + S.sc[1] + ' ' + TEAM_NAMES[1];
  $('modehud').textContent = h; $('modehud').classList.toggle('hidden', !h);
  $('actbar').classList.toggle('hidden', !act); if (act) { $('actbar').firstElementChild.style.width = Math.min(100, act * 100) + '%'; $('acttext').textContent = actT; }
  if (TOUCH) $('tUse').classList.toggle('hidden', S.mode !== 'bomb');
  $('bombico').classList.toggle('hidden', !(p.bomb && p.alive));
}
function renderBoard() {
  const p = me(); const rows = t => [...S.players.values()].filter(q => q.team === t).sort((a, b) => b.k - a.k)
    .filter(q => !q.dummy).map(q => `<tr class="${q.id === myId ? 'me' : ''} ${q.alive ? '' : 'dead'}"><td>${PROG.rankIcon(q.rk || 0, 20)} ${esc(q.name)}${q.bot ? ' <span class="note">бот</span>' : ''}${q.bomb && p && p.team === 0 ? ' 💣' : ''}</td><td>${q.k}</td><td>${q.hs || 0}</td><td>${q.d}</td><td>${S.mode === 'gungame' ? (q.gg + 1) + '/' + GG_LADDER.length : p && q.team === p.team && !MD().free ? '$' + q.money : ''}</td></tr>`).join('');
  const M = MD(), last = S.mode === 'gungame' ? 'Уровень' : M.free ? '' : 'Деньги';
  const foot = M.rounds ? `Раунд ${S.rd} · до ${M.winTo} побед` : S.mode === 'tdm' ? `до ${M.killsTo} убийств команды` : S.mode === 'gungame' ? `финал — убийство ножом` : '';
  $('board').innerHTML = `<p class="note" style="margin:0 0 4px">${M.name}</p>` + [0, 1].filter(t => S.mode !== 'training' || t === 0).map(t => `<h3 class="c${t}" style="margin:6px 0;font:400 18px 'Russo One'">${TEAM_NAMES[t]} — ${S.sc[t]}</h3><table><tr><th>Боец</th><th>Убийства</th><th>В голову</th><th>Смерти</th><th>${last}</th></tr>${rows(t)}</table>`).join('') + `<p class="note">${foot} · боты: ${{ novice: 'новички', easy: 'лёгкие', normal: 'обычные', hard: 'сильные' }[S.diff] || ''}</p>`;
}
function onOver(e) {
  const [, win, extra] = e, p = me();
  if (S.mode === 'training') {
    const st = extra || (game && game.stat) || { shots: 0, hits: 0, heads: 0 };
    const r = PROG.onOver(true, 'training', st);
    addCoins(Math.min(80, Math.floor(st.hits / 2)), 'тренировка');
    overText = { h: 'Тренировка окончена', n: `Попаданий: ${st.hits} · в голову: ${st.heads} · выстрелов: ${st.shots} · точность: ${r.acc}%` + (r.rec ? ' — новый рекорд!' : ' · рекорд: ' + PROG.state().best.training.hits) };
    showCenter('Время вышло', overText.n, 60); setTimeout(showOver, 1200); return;
  }
  const won = win === -1 ? null : p && p.team === win;
  PROG.onOver(won, S.mode);
  if (p) addCoins(won ? 150 : 40, won ? 'победа в матче' : 'за матч');
  const who = typeof extra === 'string' && S.players.get(extra);
  overText = { h: won === null ? 'Ничья' : won ? 'Победа!' : 'Поражение', n: (who ? 'Победил ' + who.name + ' (' + TEAM_NAMES[who.team] + '). ' : '') + 'Счёт ' + S.sc[0] + ' : ' + S.sc[1] + '.' };
  showCenter(overText.h, (who ? 'Победил ' + who.name + ' · ' : '') + 'Матч окончен: ' + S.sc[0] + ' : ' + S.sc[1], 60); setTimeout(showOver, 1500);
}
let overText = null;
function showOver() {
  $('pause').classList.remove('hidden'); paused = role === 'solo';
  const p = me(); const won = p && p.team === S.win;
  $('pause').querySelector('h3').textContent = overText ? overText.h : won ? 'Победа!' : 'Поражение';
  $('pausenote').textContent = `${overText ? overText.n : 'Счёт ' + S.sc[0] + ' : ' + S.sc[1] + '.'} ${role === 'client' ? 'Ждём, пока создатель комнаты начнёт новый матч.' : ''}`;
  $('resume').textContent = role === 'client' ? 'Продолжить' : 'Новый матч';
  if (!DEBUG && !TOUCH) document.exitPointerLock();
}

// ---------------- Камера и модели ----------------
function dropModel(id) { const m = models.get(id); if (m) { scene.remove(m); models.delete(id); } }
function updateModels(dt) {
  for (const [id, p] of S.players) {
    let m = models.get(id);
    const lk = lookOf(p);
    if (!m || m.userData.team !== p.team || m.userData.look !== lk) { dropModel(id); m = makeChar(p.team, hashId(p.id), lk); m.userData.look = lk; models.set(id, m); }
    if (id !== myId) { const wk = wkOf(p), sk = skinOf(p, wk), st = p.stk || (p.st && p.st[wk]) || '', hk = wk + '|' + sk + '|' + (p.kn || '') + '|' + st; if (m.userData.holdKey !== hk) { m.userData.holdKey = hk; MDL.setHeld(m, buildItem(wk, sk, p.kn, st)); } }
    if (p.rx === undefined) { p.rx = p.x; p.rz = p.z; p.ryaw = p.yaw; }
    const k = role === 'client' ? Math.min(1, dt * 14) : 1;
    if (Math.hypot(p.x - p.rx, p.z - p.rz) > 4) { p.rx = p.x; p.rz = p.z; }
    p.rx += (p.x - p.rx) * k; p.rz += (p.z - p.rz) * k;
    let dy = p.yaw - p.ryaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; p.ryaw += dy * k;
    const u = m.userData, mine = id === myId, spec = L.spec === id && !(me() && me().alive);
    m.visible = !mine && !spec;
    m.position.set(p.rx, 0, p.rz); m.rotation.y = p.ryaw;
    u.marker.visible = me() && p.team === me().team && p.alive && !mine;
    if (!p.alive) { u.fall = Math.min(1, u.fall + dt * 3); }
    else u.fall = 0;
    u.body.rotation.x = -u.fall * 1.45; u.body.position.y = u.fall * .15;
    const crouch = p.cr && p.alive ? 1 : 0;
    u.body.position.y -= crouch * .38;
    const mv = p.alive ? (p.mv || 0) : 0;
    u.phase += dt * mv * 2.4;
    const sw = Math.sin(u.phase) * .7 * Math.min(1, mv / 4);
    u.legs[0].rotation.x = sw - crouch * 1.1; u.legs[1].rotation.x = -sw - crouch * 1.1;
    u.legs.forEach(l => l.position.z = crouch * -.2);
    u.arms.rotation.x = p.alive ? p.pitch : 0; u.head.rotation.x = p.alive ? p.pitch * .5 : 0;
    // Шаги чужих бойцов
    if (!mine && p.alive && mv > 3.5) { u.st = (u.st || 0) - dt * mv; if (u.st <= 0) { u.st = 2.4; const d = Math.hypot(p.rx - L.x, p.rz - L.z); if (d < 22) SND.step(d, panOf(p.rx, p.rz)); } }
  }
}
// Перезарядка: у каждого вида оружия своё движение
const bump = (k, a, b) => k < a || k > b ? 0 : Math.sin((k - a) / (b - a) * Math.PI);
const smooth = (a, b, k) => { const t = Math.max(0, Math.min(1, (k - a) / (b - a))); return t * t * (3 - 2 * t); };
function reloadPose() {
  const o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  if (!(L.reload > 0) || L.cur === 'knife' || L.cur === 'nade') return o;
  const w = WEAPONS[curW()], k = 1 - L.reload / w.reload, env = smooth(0, .14, k) * (1 - smooth(.86, 1, k)), kind = iconKind(curW());
  if (kind === 'pistol') { o.rx = .4 * env; o.rz = .25 * env; o.y = -.03 * env - .04 * bump(k, .3, .5); o.z = .03 * bump(k, .72, .86); }
  else if (kind === 'shotgun') { o.rz = .45 * env; o.rx = -.15 * env; o.y = -.04 * env + .015 * Math.sin(k * Math.PI * 8) * env; }
  else if (kind === 'sniper') { o.rz = .3 * env; o.rx = -.1 * env; o.y = -.04 * env - .05 * bump(k, .35, .55); o.x = -.025 * (bump(k, .12, .3) + bump(k, .72, .9)); }
  else { const lmg = kind === 'lmg'; o.rz = (lmg ? .2 : .55) * env; o.rx = (lmg ? -.45 : -.25) * env; o.y = -.06 * env - .06 * bump(k, .28, .46) + .03 * bump(k, .6, .7); o.rx += .12 * bump(k, .6, .7); o.ry = .1 * env; }
  return o;
}
function updateCamera(dt) {
  const p = me();
  camera.fov += ((L.scoped ? (WEAPONS[curW()].zoom || 20) : settings.fov) - camera.fov) * Math.min(1, dt * 20); camera.updateProjectionMatrix();
  if (vmCur) vmCur.visible = false;
  if (p && p.alive) {
    const ey = L.y + 1.62 - .47 * L.crH;
    camera.position.set(L.x, ey, L.z);
    camera.rotation.set(0, 0, 0, 'YXZ'); camera.rotation.order = 'YXZ';
    camera.rotation.y = L.yaw + L.recY; camera.rotation.x = L.pitch + L.recP;
    const v = getVM(); v.visible = !L.scoped;
    L.kick = Math.max(0, (L.kick || 0) - dt * 12);
    // Анимации: удар ножом и бросок гранаты
    const ps = v.userData.pose; v.position.set(...ps.p); v.rotation.set(...ps.r);
    if (L.swing > 0) {
      L.swing = Math.max(0, L.swing - dt / (L.swingHeavy ? .55 : .32)); const k = Math.sin((1 - L.swing) * Math.PI);
      if (L.swingHeavy) { v.position.z -= k * .22; v.rotation.x -= k * .5; }
      else { v.rotation.y += k * 1.1 * L.swingSide; v.rotation.z += k * .8 * L.swingSide; v.position.x -= k * .12 * L.swingSide; v.rotation.x -= k * .3; }
    }
    if (L.insp > 0) {
      if (mouseDown || L.reload > 0 || L.swap > 0 || L.swing > 0) L.insp = 0;
      L.insp = Math.max(0, L.insp - dt); const k = 1 - L.insp / 2.4, e = Math.sin(Math.min(1, k * 1.25) * Math.PI), tw = Math.sin(k * Math.PI * 2);
      v.rotation.y += e * (1.1 + .5 * tw); v.rotation.z += e * .55 * tw + e * .3; v.rotation.x += e * .25;
      v.position.x -= e * .09; v.position.y += e * .05; v.position.z -= e * .09;
    }
    if (L.throwT > 0) { L.throwT = Math.max(0, L.throwT - dt * 1.9); const k = L.throwT > .55 ? (1 - L.throwT) / .45 : L.throwT / .55; v.position.y += k * .08; v.position.z += k * .14; v.rotation.x -= k * .9; }
    if (L.shake > 0) { L.shake = Math.max(0, L.shake - dt * 2); camera.rotation.x += (Math.random() - .5) * L.shake * .05; camera.rotation.y += (Math.random() - .5) * L.shake * .05; }
    const speed = Math.hypot(L.vx, L.vz); L.bob = (L.bob || 0) + dt * speed * 1.8;
    const rp = reloadPose();
    vm.position.set(vmBase.x + Math.sin(L.bob) * .012 * Math.min(1, speed / 4) + rp.x, vmBase.y + Math.abs(Math.cos(L.bob)) * .012 * Math.min(1, speed / 4) + rp.y - (L.swap || 0) * .4, vmBase.z + L.kick * .05 + rp.z);
    const sw = Math.min(1, (L.swap || 0) / .35);   // доставание оружия: снизу, с поворотом
    vm.rotation.set(L.kick * .08 + rp.rx - sw * sw * 1.1, sw * .35 + rp.ry, sw * .5 + rp.rz);
    v.updateMatrix(); flash.position.copy(v.userData.tip).applyMatrix4(v.matrix);
    L.spec = null; if (killcam) { killcam = null; $('kcam').classList.add('hidden'); }
  } else if (killcam && killcam.t > 0 && S.players.get(killcam.id)) {
    killcam.t -= dt;
    const k = S.players.get(killcam.id), kx = k.rx ?? k.x, kz = k.rz ?? k.z, ky = k.cr ? 1.15 : 1.62;
    const back = Math.min(1, (2.8 - killcam.t) / .8);   // плавно отъезжаем за спину убийцы
    const dx = killcam.x - kx, dz = killcam.z - kz, D = Math.hypot(dx, dz) || 1;
    camera.position.set(kx - dx / D * 1.6 * back, ky + .45 * back, kz - dz / D * 1.6 * back);
    camera.rotation.order = 'YXZ'; camera.lookAt(killcam.x, killcam.y - .4, killcam.z);
    if (killcam.t <= 0) { killcam = null; $('kcam').classList.add('hidden'); }
  } else {
    if (killcam) { killcam = null; $('kcam').classList.add('hidden'); }
    // Наблюдение за живым союзником
    const allies = [...S.players.values()].filter(q => q.alive && p && q.team === p.team && q.id !== myId);
    if (L.clicked && allies.length) { const i = allies.findIndex(q => q.id === L.spec); L.spec = allies[(i + 1) % allies.length].id; }
    L.clicked = false;
    if (!L.spec || !allies.some(q => q.id === L.spec)) L.spec = allies.length ? allies[0].id : null;
    const sp = L.spec && S.players.get(L.spec);
    camera.rotation.order = 'YXZ';
    if (sp) { camera.position.set(sp.rx ?? sp.x, sp.cr ? 1.15 : 1.62, sp.rz ?? sp.z); camera.rotation.set(sp.pitch, sp.ryaw ?? sp.yaw, 0); }
    else { const t = performance.now() / 9000; camera.position.set(GW + Math.sin(t) * 30, 48, GH + Math.cos(t) * 30); camera.lookAt(GW, 0, GH); }
  }
  camera.userData.sky.position.copy(camera.position);
  if (flash.visible) { flash.userData.t -= dt; if (flash.userData.t <= 0) flash.visible = false; }
  flashLight.intensity = Math.max(0, flashLight.intensity - dt * 120);
}
function updateFx(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) { const t = tracers[i]; t.t -= dt; t.o.material.opacity = Math.max(0, t.t / .08) * .8; if (t.t <= 0) { scene.remove(t.o); t.o.geometry.dispose(); tracers.splice(i, 1); } }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t -= dt; const k = 1 - p.t / .45; p.o.scale.setScalar(p.s * (1 + k)); p.o.material.opacity = Math.max(0, 1 - k); if (p.t <= 0) { scene.remove(p.o); puffs.splice(i, 1); } }
  for (let i = remoteFlash.length - 1; i >= 0; i--) { const p = remoteFlash[i]; p.t -= dt; if (p.t <= 0) { scene.remove(p.o); remoteFlash.splice(i, 1); } }
}

// ---------------- Главный цикл ----------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if (inGame) {
    if (role !== 'client') hostTick(dt);
    if (role === 'host') hostNetTick(dt);
    localUpdate(dt);
    updateModels(dt); updateCamera(dt); if (mapAnim) mapAnim(dt); updateFx(dt); updateNadeFx(dt); updateFires(dt); updateShells(dt); updatePlanks(dt); updateBombFx(dt); updateSpotted(dt); updateHud(dt); drawRadar();
    renderer.render(scene, camera);
  } else if (!$('menu').classList.contains('hidden') || !$('lobby').classList.contains('hidden')) {
    // Фон меню — облёт карты
    const t = now / 14000; camera.position.set(GW + Math.sin(t) * 34, 26, GH + Math.cos(t) * 34); camera.lookAt(GW, 0, GH);
    camera.userData.sky.position.copy(camera.position); if (mapAnim) mapAnim(dt);
    if (vmCur) vmCur.visible = false;
    if ($('menu').classList.contains('hidden')) renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Хост в фоновой вкладке: игра не должна вставать для остальных
setInterval(() => { if (document.hidden && inGame && role === 'host') { const now = performance.now(), dt = Math.min(1, (now - last) / 1000); last = now; hostTick(dt); hostNetTick(dt); } }, 100);

// ---------------- Меню и лобби ----------------
$('name').value = store.get('name', '') || (QS.get('name') || '').slice(0, 16);
$('diff').value = store.get('diff2', 'easy');
if (QS.get('join')) $('code').value = QS.get('join').toUpperCase().slice(0, 5);
const myName = () => { const n = $('name').value.trim().slice(0, 16) || 'Игрок'; store.set('name', n); return n; };
const pickTeam = () => { const v = $('team').value; return v === 'r' ? (Math.random() < .5 ? 0 : 1) : +v; };
$('diff').onchange = () => store.set('diff2', $('diff').value);
// Выбор карты
// ---------------- Редактор карт ----------------
const myMaps = () => store.get('maps', {});
function loadMyMaps() { for (const [id, d] of Object.entries(myMaps())) if (analyzeMap(d.rows).ok) registerMap(id, { name: d.name, rows: d.rows, theme: d.theme, mid: analyzeMap(d.rows).mid, custom: true }); }
function fillMapSelects() {
  const cur = $('mapsel').value, cl = $('lobbymap').value;
  const opt = k => `<option value="${k}">${MAPS[k].custom ? '✎ ' : ''}${esc(MAPS[k].name)}</option>`;
  $('mapsel').innerHTML = '<option value="random">Случайная</option>' + MAP_IDS.map(opt).join('');
  $('lobbymap').innerHTML = MAP_IDS.map(opt).join('');
  if (cur && MAPS[cur] || cur === 'random') $('mapsel').value = cur;
  if (cl && MAPS[cl]) $('lobbymap').value = cl;
}
const ED_PAL = [['.', 'Пол', '#8a8478'], ['#', 'Стена', '#d9b98a'], ['H', 'Ящик', '#4f7466'], ['c', 'Укрытие', '#a8743c'], ['T', 'Спавн атаки', '#e0663a'], ['D', 'Спавн защиты', '#4a8fd8'], ['a', 'Точка A', '#c0392b'], ['b', 'Точка B', '#8e44ad']];
const ED = { rows: null, ch: '#', tool: 'brush', size: 1, mirror: false, id: null, down: false, from: null, hover: null, undo: [] };
const edEmpty = () => Array.from({ length: 40 }, (_, z) => Array.from({ length: 40 }, (_, x) => x === 0 || z === 0 || x === 39 || z === 39 ? '#' : '.'));
function edOpen() {
  $('menu').classList.add('hidden'); $('editor').classList.remove('hidden');
  if (!ED.rows) edLoad(MAPS.desert.rows, null, 'Моя карта', 'desert');
  edRenderUI(); edDraw();
}
function edLoad(rows, id, name, theme) { ED.rows = rows.map(r => [...r]); ED.id = id; $('edname').value = name; $('edtheme').value = theme || 'desert'; ED.undo = []; edDraw(); edCheck(); }
function edRenderUI() {
  $('edpal').innerHTML = ED_PAL.map(([c, n, col]) => `<button class="edc${ED.ch === c ? ' on' : ''}" data-c="${c}"><i style="background:${col}"></i>${n}</button>`).join('');
  document.querySelectorAll('#edtools [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === ED.tool));
  $('edmirror').classList.toggle('on', ED.mirror); $('edsize').textContent = 'Кисть ' + ED.size + '×' + ED.size;
  const mm = myMaps();
  $('edmine').innerHTML = '<option value="">— мои карты —</option>' + Object.entries(mm).map(([id, d]) => `<option value="${id}"${id === ED.id ? ' selected' : ''}>${esc(d.name)}</option>`).join('');
  $('edtpl').innerHTML = '<option value="">— взять за основу —</option><option value="_empty">Пустая</option>' + Object.keys(MAPS).filter(k => !MAPS[k].hidden && !MAPS[k].custom).map(k => `<option value="${k}">${MAPS[k].name}</option>`).join('');
}
function edDraw() {
  const cv = $('edcv'), g = cv.getContext('2d'), s = cv.width / 40, col = Object.fromEntries(ED_PAL.map(p => [p[0], p[2]]));
  for (let z = 0; z < 40; z++) for (let x = 0; x < 40; x++) { g.fillStyle = col[ED.rows[z][x]] || '#000'; g.fillRect(x * s, z * s, s, s); }
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i <= 40; i++) { g.moveTo(i * s + .5, 0); g.lineTo(i * s + .5, 40 * s); g.moveTo(0, i * s + .5); g.lineTo(40 * s, i * s + .5); }
  g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(20 * s, 0); g.lineTo(20 * s, 40 * s); g.stroke();
  g.fillStyle = '#fff'; g.font = `bold ${s * 1.4}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const k of ['a', 'b', 'T', 'D']) { let sx = 0, sz = 0, n = 0; for (let z = 0; z < 40; z++) for (let x = 0; x < 40; x++) if (ED.rows[z][x] === k) { sx += x; sz += z; n++; } if (n) g.fillText(k === 'T' ? 'Т' : k === 'D' ? 'СН' : k.toUpperCase(), (sx / n + .5) * s, (sz / n + .5) * s); }
  if (ED.hover) {
    const [hx, hz] = ED.hover; g.strokeStyle = '#fff'; g.lineWidth = 2;
    if (ED.tool === 'rect' && ED.from) { const [x0, z0] = ED.from; g.strokeRect(Math.min(x0, hx) * s, Math.min(z0, hz) * s, (Math.abs(hx - x0) + 1) * s, (Math.abs(hz - z0) + 1) * s); }
    else g.strokeRect(hx * s, hz * s, ED.size * s, ED.size * s);
  }
}
function edSet(x, z, ch) {
  const put = (x, z) => { if (x <= 0 || z <= 0 || x >= 39 || z >= 39) return; ED.rows[z][x] = ch; };
  put(x, z);
  if (ED.mirror) { const mx = 39 - x; const mc = ch === 'a' ? 'b' : ch === 'b' ? 'a' : ch; if (!(mx <= 0 || mx >= 39 || z <= 0 || z >= 39)) ED.rows[z][mx] = mc; }
}
function edApply(x0, z0, x1, z1) { for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) edSet(x, z, ED.ch); }
function edCell(e) { const cv = $('edcv'), r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(39, Math.floor((e.clientX - r.left) / r.width * 40))), Math.max(0, Math.min(39, Math.floor((e.clientY - r.top) / r.height * 40)))]; }
function edCheck() {
  const rows = ED.rows.map(r => r.join('')), res = analyzeMap(rows);
  $('edstat').innerHTML = res.ok ? `<span class="good">Карта в порядке.</span> Путь от спавна атаки: до A — ${res.len.a}, до B — ${res.len.b}, до спавна защиты — ${res.len.D} клеток.`
    : '<span class="bad">Нужно исправить:</span><br>' + res.err.map(esc).join('<br>');
  return res;
}
$('edcv').addEventListener('pointerdown', e => {
  e.preventDefault(); $('edcv').setPointerCapture(e.pointerId);
  ED.undo.push(ED.rows.map(r => r.slice())); if (ED.undo.length > 40) ED.undo.shift();
  ED.down = true; const [x, z] = edCell(e);
  if (ED.tool === 'rect') ED.from = [x, z];
  else if (ED.tool === 'fill') { edFill(x, z); ED.down = false; edDraw(); edCheck(); }
  else { edApply(x, z, x + ED.size - 1, z + ED.size - 1); edDraw(); }
});
$('edcv').addEventListener('pointermove', e => { const [x, z] = edCell(e); ED.hover = [x, z]; if (ED.down && ED.tool === 'brush') edApply(x, z, x + ED.size - 1, z + ED.size - 1); edDraw(); });
$('edcv').addEventListener('pointerleave', () => { if (!ED.down) { ED.hover = null; edDraw(); } });
addEventListener('pointerup', e => {
  if (!ED.down) return; ED.down = false;
  if (ED.tool === 'rect' && ED.from) { const [x, z] = edCell(e); edApply(ED.from[0], ED.from[1], x, z); ED.from = null; }
  edDraw(); edCheck();
});
function edFill(x, z) {
  const from = ED.rows[z][x]; if (from === ED.ch) return;
  const q = [[x, z]], seen = new Set();
  while (q.length) { const [cx, cz] = q.pop(); const k = cx + cz * 40; if (seen.has(k) || cx <= 0 || cz <= 0 || cx >= 39 || cz >= 39 || ED.rows[cz][cx] !== from) continue; seen.add(k); edSet(cx, cz, ED.ch); q.push([cx + 1, cz], [cx - 1, cz], [cx, cz + 1], [cx, cz - 1]); }
}
$('edpal').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; ED.ch = b.dataset.c; edRenderUI(); });
$('edtools').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.tool) ED.tool = b.dataset.tool;
  else if (b.id === 'edsize') ED.size = ED.size === 1 ? 2 : ED.size === 2 ? 3 : 1;
  else if (b.id === 'edmirror') ED.mirror = !ED.mirror;
  else if (b.id === 'edundo') { if (ED.undo.length) { ED.rows = ED.undo.pop(); edDraw(); edCheck(); } }
  edRenderUI();
});
$('edtpl').onchange = () => { const v = $('edtpl').value; if (!v) return; edLoad(v === '_empty' ? edEmpty().map(r => r.join('')) : MAPS[v].rows, null, v === '_empty' ? 'Моя карта' : MAPS[v].name + ' (копия)', v === '_empty' ? 'desert' : v); edRenderUI(); };
$('edmine').onchange = () => { const id = $('edmine').value, d = myMaps()[id]; if (d) { edLoad(d.rows, id, d.name, d.theme); edRenderUI(); } };
function edSave() {
  const res = edCheck(); if (!res.ok) { SND.beep(200, .12, .15, 'square'); return null; }
  const rows = ED.rows.map(r => r.join('')), name = ($('edname').value.trim() || 'Моя карта').slice(0, 24), theme = $('edtheme').value, id = mapHash(rows.concat([name, theme]));
  const mm = myMaps(); if (ED.id && ED.id !== id) { delete mm[ED.id]; unregisterMap(ED.id); }
  if (Object.keys(mm).length >= 12 && !mm[id]) { $('edstat').innerHTML = '<span class="bad">Можно хранить до 12 карт — удалите какую-нибудь.</span>'; return null; }
  mm[id] = { name, rows, theme }; store.set('maps', mm); ED.id = id;
  registerMap(id, { name, rows, theme, mid: res.mid, custom: true }); fillMapSelects(); edRenderUI();
  $('edstat').innerHTML = '<span class="good">Сохранено.</span> Карта появилась в списке карт в меню и в лобби.'; SND.beep(900, .06, .12, 'triangle');
  return id;
}
$('edsave').onclick = edSave;
$('edplay').onclick = () => { const id = edSave(); if (!id) return; $('editor').classList.add('hidden'); $('menu').classList.remove('hidden'); $('mapsel').value = id; store.set('map', id); applyMap(id); $('solo').click(); };
$('eddel').onclick = () => { if (!ED.id) return; const mm = myMaps(); delete mm[ED.id]; store.set('maps', mm); unregisterMap(ED.id); ED.id = null; fillMapSelects(); edRenderUI(); $('edstat').textContent = 'Карта удалена из списка.'; };
$('edclose').onclick = () => { $('editor').classList.add('hidden'); $('menu').classList.remove('hidden'); };
$('edbtn').onclick = edOpen;
$('edtheme').innerHTML = Object.keys(THEMES).filter(k => k !== 'range').map(k => `<option value="${k}">${MAPS[k] ? MAPS[k].name : k}</option>`).join('');
// Свои карты в сетевой игре: хост пересылает клеточную схему, клиент проверяет её сам
const mapMsg = id => ({ t: 'map', id, name: MAPS[id].name, rows: MAPS[id].rows, theme: MAPS[id].theme });
function recvMap(m) {
  if (typeof m.id !== 'string' || !/^u[0-9a-z]{1,9}$/.test(m.id) || MAPS[m.id] && !MAPS[m.id].custom) return;
  const res = analyzeMap(m.rows); if (!res.ok) return;
  const theme = THEMES[m.theme] && m.theme !== 'range' ? m.theme : 'desert';
  registerMap(m.id, { name: String(m.name || 'Карта').slice(0, 24), rows: m.rows.slice(), theme, mid: res.mid, custom: true, hidden: true });
}

loadMyMaps(); fillMapSelects();
$('mapsel').value = MAPS[store.get('map', 'desert')] || store.get('map') === 'random' ? store.get('map', 'desert') : 'desert';
const pickMap = () => { const v = $('mapsel').value, std = MAP_IDS.filter(k => !MAPS[k].custom); return v === 'random' ? std[Math.floor(Math.random() * std.length)] : v; };
$('mapsel').onchange = () => { store.set('map', $('mapsel').value); if ($('mapsel').value !== 'random') applyMap($('mapsel').value); };
applyMap($('mapsel').value === 'random' ? 'desert' : $('mapsel').value);
$('lobbymap').onchange = () => { if (role !== 'host' || !game || S.ph !== 'lobby') return; game.map = setMap($('lobbymap').value); applyMap(game.map); syncFromGame(); renderLobby(); if (MAPS[game.map].custom) net.broadcast(mapMsg(game.map)); net.broadcast(game.snapshot()); };

// Режим игры
let selMode = MODES[store.get('mode', 'bomb')] ? store.get('mode', 'bomb') : 'bomb';
function renderModes() {
  $('modes').innerHTML = Object.entries(MODES).map(([k, m]) => `<button data-m="${k}" class="${k === selMode ? 'on' : ''}">${m.short}</button>`).join('');
  $('modedesc').textContent = MODES[selMode].desc;
  const tr = selMode === 'training';
  $('mapsel').disabled = tr; $('team').disabled = tr || selMode === 'gungame' && false;
  $('solo').textContent = tr ? 'Начать тренировку' : selMode === 'duel' ? 'Дуэль с ботом' : 'Играть с ботами';
}
$('modes').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; selMode = b.dataset.m; store.set('mode', selMode); renderModes(); });
renderModes();
$('lobbymode').innerHTML = Object.entries(MODES).filter(([k]) => k !== 'training').map(([k, m]) => `<option value="${k}">${m.name}</option>`).join('');
$('lobbymode').onchange = () => { if (role !== 'host' || !game || S.ph !== 'lobby') return; const map = game.map, fill = game.fill, pl = game.players; game = Object.assign(new Game({ diff: game.diff, fill, map, mode: $('lobbymode').value }), {}); for (const [id, p] of pl) if (!p.bot) game.players.set(id, p); syncFromGame(); renderLobby(); net.broadcast(game.snapshot()); };
$('solo').onclick = () => {
  game = new Game({ diff: $('diff').value, fill: true, map: pickMap(), mode: selMode }); myId = 'me'; applyMap(game.map);
  game.setCosmetics(game.addPlayer(myId, myName(), pickTeam(), false), myCos());
  game.startMatch(); syncFromGame(); resetLocal(); startRole('solo');
};
function resetLocal() { L.sp = -1; L.sp2 = -1; L.spec = null; spotted.clear(); for (const id of [...models.keys()]) dropModel(id); $('feed').innerHTML = ''; }
$('host').onclick = () => {
  $('menuerr').textContent = '';
  if (!window.Peer) { $('menuerr').textContent = 'Не загрузилась сетевая библиотека.'; return; }
  game = new Game({ diff: $('diff').value, fill: true, map: pickMap(), mode: selMode === 'training' ? 'bomb' : selMode }); myId = 'host'; applyMap(game.map);
  game.setCosmetics(game.addPlayer(myId, myName(), pickTeam(), false), myCos()); syncFromGame(); role = 'host';
  showLobby(true);
  const tryHost = (n) => {
    const code = n === 0 ? myFC : randomCode();
    net = new HostNet(code, {
      ready: c => { $('lobbycode').textContent = c; $('codebox').classList.remove('hidden'); $('lobbystatus').textContent = 'Комната открыта. Отправьте другу код или ссылку.'; renderLobby(); },
      error: (msg, type) => { if (type === 'unavailable-id' && n < 3) { net.close(); tryHost(n + 1); } else $('lobbyerr').textContent = msg; },
      data: (id, m) => { onHostData(id, m); if (S.ph === 'lobby') { syncFromGame(); renderLobby(); net.broadcast(game.snapshot()); } },
      leave: id => { const p = game.players.get(id); if (p) { game.events.push(['msg', p.name + ' отключился']); game.removePlayer(id); dropModel(id); } syncFromGame(); if (S.ph === 'lobby') { renderLobby(); net.broadcast(game.snapshot()); } },
    });
  };
  tryHost(0);
};
$('join').onclick = () => {
  const code = $('code').value.trim().toUpperCase();
  $('menuerr').textContent = '';
  if (code.length < 5) { $('menuerr').textContent = 'Введите код из 5 символов.'; return; }
  if (!window.Peer) { $('menuerr').textContent = 'Не загрузилась сетевая библиотека.'; return; }
  role = 'client'; game = null; S.players = new Map(); showLobby(false); $('lobbystatus').textContent = 'Подключаемся к комнате ' + code + '…';
  const team = $('team').value;
  net = new ClientNet(code, {
    open: id => { myId = id; resetLocal(); net.send({ t: 'hello', name: myName(), team: team === 'r' ? null : +team, cos: myCos() }); $('lobbystatus').textContent = 'Вы в комнате ' + code + '. Ждём, пока создатель начнёт матч.'; },
    data: onClientData,
    error: msg => { $('lobbyerr').textContent = msg; },
    closed: () => { if (inGame) { showCenter('Соединение потеряно', 'Создатель комнаты вышел или пропала сеть', 30); } else $('lobbyerr').textContent = 'Соединение закрыто.'; },
  });
};
$('code').addEventListener('keydown', e => { if (e.key === 'Enter') $('join').click(); });
// ---------------- Друзья ----------------
// Личный код игрока: когда он создаёт комнату, она открывается под этим кодом — друзья видят, что он в игре
const FC_RE = /^[A-Z2-9]{5}$/;
const myFC = (() => { let c = store.get('fc', ''); if (!FC_RE.test(c)) { c = randomCode(); store.set('fc', c); } return c; })();
const friends = () => store.get('friends', []).filter(f => f && FC_RE.test(f.code));
const saveFriends = l => store.set('friends', l.slice(0, 40));
const fStatus = new Map(); let fProbe = null;
const inviteURL = code => location.origin + location.pathname + '?join=' + code;
function addFriend(code, name) {
  code = String(code || '').trim().toUpperCase(); if (!FC_RE.test(code) || code === myFC) return false;
  const l = friends(), f = l.find(x => x.code === code);
  if (f) { if (name) f.name = String(name).slice(0, 16); } else l.push({ code, name: String(name || 'Друг').slice(0, 16) });
  saveFriends(l); return true;
}
function renderFriends() {
  $('fmycode').textContent = myFC;
  const l = friends();
  $('flist').innerHTML = l.length ? l.map(f => {
    const st = fStatus.get(f.code);
    const s = st === undefined ? '<span class="note">проверяем…</span>' : st ? `<span class="good">играет</span> <span class="note">${esc(MODES[st.mode] ? MODES[st.mode].short : '')} · ${esc(st.map || '')} · ${st.n} чел. · ${st.ph === 'lobby' ? 'в лобби' : 'идёт матч'}</span>` : '<span class="note">не в игре</span>';
    return `<div class="friend"><div><b>${esc(f.name)}</b> <span class="note">${f.code}</span><br>${s}</div>${st ? `<button class="btn" data-fj="${f.code}">Войти</button>` : ''}<button class="btn ghost" data-fdel="${f.code}" title="Удалить">✕</button></div>`;
  }).join('') : '<p class="note">Список пуст. Добавьте друга по его коду или кнопкой «В друзья» в лобби.</p>';
}
function probeFriends() {
  const l = friends(); fStatus.clear(); renderFriends();
  if (fProbe) fProbe();
  fProbe = probeRooms(l.map(f => f.code), (code, info) => { fStatus.set(code, info ? { mode: info.mode, map: info.map, n: info.n | 0, ph: info.ph } : null); if (!$('friends').classList.contains('hidden')) renderFriends(); });
}
$('fbtn').onclick = () => { $('menu').classList.add('hidden'); $('friends').classList.remove('hidden'); probeFriends(); };
$('fclose').onclick = () => { $('friends').classList.add('hidden'); $('menu').classList.remove('hidden'); };
$('frefresh').onclick = probeFriends;
// Промокоды: хранится только хеш кода; каждый код срабатывает один раз на устройстве
const PROMOS = { '1hnp8sq': 10000 };
const promoHash = s => { let x = 0x811c9dc5; for (const c of s) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619) >>> 0; } return x.toString(36); };
$('promobtn').onclick = () => {
  const code = $('promo').value.trim().toUpperCase(), h = promoHash('rubezh:' + code), used = store.get('promo', []), msg = $('promomsg');
  if (!code) return;
  if (!PROMOS[h]) { msg.textContent = 'Такого промокода нет.'; return; }
  if (used.includes(h)) { msg.textContent = 'Этот промокод уже использован на этом устройстве.'; return; }
  used.push(h); store.set('promo', used); addCoins(PROMOS[h], 'промокод');
  $('menucoins').textContent = inv.coins; $('promo').value = ''; msg.textContent = `Начислено ${PROMOS[h]} кр.!`; SND.initAudio(); SND.caseWin(2);
};
$('fadd').onclick = () => { if (addFriend($('fcode').value, $('fname').value)) { $('fcode').value = ''; $('fname').value = ''; $('ferr').textContent = ''; probeFriends(); } else $('ferr').textContent = 'Код друга — 5 символов (латиница и цифры), и это не ваш код.'; };
$('fcopy').onclick = async () => { const u = inviteURL(myFC); try { await navigator.clipboard.writeText(u); $('fcopied').textContent = 'Скопировано: ' + u; } catch (e) { $('fcopied').textContent = u; } };
$('flist').addEventListener('click', e => {
  const j = e.target.closest('[data-fj]'), d = e.target.closest('[data-fdel]');
  if (j) { $('friends').classList.add('hidden'); $('menu').classList.remove('hidden'); $('code').value = j.dataset.fj; $('join').click(); }
  if (d) { saveFriends(friends().filter(f => f.code !== d.dataset.fdel)); renderFriends(); }
});
// Приглашение по ссылке
if (QS.get('join')) {
  const code = QS.get('join').toUpperCase().slice(0, 5);
  $('invite').classList.remove('hidden'); $('invitecode').textContent = code;
  $('invitego').onclick = () => { $('code').value = code; $('join').click(); };
}

function showLobby(isHost) {
  $('menu').classList.add('hidden'); $('lobby').classList.remove('hidden');
  $('hostopts').classList.toggle('hidden', !isHost); $('codebox').classList.add('hidden'); $('lobbyerr').textContent = '';
  $('lobbytitle').textContent = isHost ? 'Ваша комната' : 'Комната';
  $('lobbystatus').textContent = isHost ? 'Создаём комнату…' : 'Подключение…';
  renderLobby();
}
function renderLobby() {
  for (const t of [0, 1]) $('l' + t).innerHTML = [...S.players.values()].filter(p => p.team === t && !p.bot).map(p => `<li>${esc(p.name)}${p.id === myId ? ' <span class="note">(вы)</span>' : ''}${p.id === 'host' ? ' <span class="note">создатель</span>' : ''}${p.fc && p.id !== myId && p.fc !== myFC && !friends().some(f => f.code === p.fc) ? ` <button class="btn ghost mini" data-addf="${p.fc}" data-n="${esc(p.name)}">+ в друзья</button>` : ''}</li>`).join('') || '<li class="note">пока никого</li>';
  if (role === 'host') { $('fill').checked = game.fill; $('lobbymap').value = game.map; $('lobbymode').value = game.mode; }
  $('lobbymapname').textContent = 'Режим: ' + MD().name + ' · карта: ' + (MAPS[curMapId] ? MAPS[curMapId].name : '—');
}
document.querySelector('#lobby .teams').addEventListener('click', e => { const b = e.target.closest('[data-addf]'); if (b && addFriend(b.dataset.addf, b.dataset.n)) { renderLobby(); $('lobbystatus').textContent = b.dataset.n + ' добавлен в друзья.'; } });
$('toatk').onclick = () => setTeam(0); $('todef').onclick = () => setTeam(1);
function setTeam(t) {
  if (role === 'host') { if (game.humans(t).length < 5) game.players.get(myId).team = t; syncFromGame(); renderLobby(); net.broadcast(game.snapshot()); }
  else if (net) net.send({ t: 'team', team: t });
}
$('fill').onchange = () => { if (game) game.fill = $('fill').checked; };
$('start').onclick = () => {
  if ((!game.fill || game.mode === 'duel') && (game.humans(0).length === 0 || game.humans(1).length === 0) && !(game.mode === 'duel' && game.fill)) { $('lobbyerr').textContent = 'Без ботов в каждой команде нужен хотя бы один игрок.'; return; }
  if (game.mode === 'duel' && (game.humans(0).length > 1 || game.humans(1).length > 1)) { $('lobbyerr').textContent = 'В дуэли — по одному игроку в команде.'; return; }
  game.startMatch(); syncFromGame(); resetLocal(); net.broadcast(game.snapshot()); startRole('host');
};
$('copylink').onclick = async () => {
  const url = location.origin + location.pathname + '?join=' + $('lobbycode').textContent;
  try { await navigator.clipboard.writeText(url); $('copied').textContent = 'Скопировано: ' + url; } catch (e) { $('copied').textContent = url; }
};
$('leave').onclick = () => location.href = location.pathname;
// Пауза
$('sens').value = settings.sens; $('sensv').textContent = (+settings.sens).toFixed(2); $('vol').value = settings.vol; $('fov').value = settings.fov; $('fovv').textContent = settings.fov;
$('sens').oninput = () => { settings.sens = +$('sens').value; $('sensv').textContent = settings.sens.toFixed(2); store.set('sens', settings.sens); };
$('vol').oninput = () => { settings.vol = +$('vol').value; SND.setVolume(settings.vol); store.set('vol', settings.vol); };
$('blood').checked = settings.blood; $('blood').onchange = () => { settings.blood = $('blood').checked; store.set('blood', settings.blood); };
$('fov').oninput = () => { settings.fov = +$('fov').value; $('fovv').textContent = settings.fov; store.set('fov', settings.fov); };
$('resume').onclick = () => {
  if (S.ph === 'over' && role !== 'client') { game.startMatch(); syncFromGame(); resetLocal(); overText = null; PROG.matchStart(S.mode, curMapId); if (net) net.broadcast(game.snapshot()); $('pause').querySelector('h3').textContent = 'Пауза'; $('resume').textContent = 'Продолжить'; }
  $('pause').classList.add('hidden'); requestLock();
};
$('quit').onclick = () => location.href = location.pathname;


// ---------------- Арсенал ----------------
let prevR = null, prevScene = null, prevCam = null; const prevCache = new Map();
function preview(key, build, tall) {
  if (prevCache.has(key)) return prevCache.get(key);
  if (!prevR) {
    prevR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); prevR.setSize(416, 240); prevR.setPixelRatio(1);
    prevR.outputColorSpace = THREE.SRGBColorSpace; prevR.toneMapping = THREE.ACESFilmicToneMapping;
    prevScene = new THREE.Scene(); prevScene.environment = makeEnv(prevR); prevScene.add(new THREE.HemisphereLight(0xffffff, 0x50463a, 1.4));
    const dl = new THREE.DirectionalLight(0xffffff, 2.6); dl.position.set(3, 4, 1); prevScene.add(dl);
    const rim=new THREE.DirectionalLight(0xffc875,3.7);rim.position.set(-3,2,-1);prevScene.add(rim);
    const fill=new THREE.DirectionalLight(0x83cdff,2);fill.position.set(0,2,-4);prevScene.add(fill);
    prevCam = new THREE.PerspectiveCamera(28, 260 / 150, .01, 30);
  }
  const obj = build(); prevScene.add(obj);
  const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const D = tall ? sz.y * 2.4 : Math.max(sz.z * 1.37, sz.y * 2.55);
  if (tall) { prevCam.position.set(c.x, c.y + .35, c.z + D); prevCam.lookAt(c.x, c.y, c.z); }
  else { prevCam.position.set(c.x + D, c.y + D * .18, c.z + D * .19); prevCam.lookAt(c); }
  prevR.render(prevScene, prevCam); const url = prevR.domElement.toDataURL('image/png');
  prevScene.remove(obj); obj.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  prevCache.set(key, url); return url;
}
// Reuse the thumbnail renderer. Only redraw the turntable on interaction.
const studio=document.createElement('dialog');
studio.id='studio';
studio.innerHTML='<header><strong></strong><button aria-label="Закрыть">×</button></header><section></section><footer>Потяни, чтобы повернуть <button aria-label="Отдалить">−</button><button aria-label="Приблизить">+</button></footer>';
document.body.append(studio);
let exhibit, center, distance, az, elevation, zoom, drag, pending;
function paintStudio(){
  pending=0;
  if(!studio.open||!exhibit)return;
  const box=studio.querySelector('section');
  const width=box.clientWidth,height=box.clientHeight;
  prevR.setSize(width*1.5,height*1.5,false);
  prevR.domElement.style.cssText="width:100%;height:100%";
  prevCam.aspect=width/height;prevCam.updateProjectionMatrix();
  const d=distance/zoom*Math.max(1,1.75/prevCam.aspect);
  prevCam.position.set(Math.cos(az)*Math.cos(elevation),Math.sin(elevation),Math.sin(az)*Math.cos(elevation)).multiplyScalar(d).add(center);
  prevCam.lookAt(center);
  prevR.render(prevScene,prevCam);
}
function repaint(){if(studio.open&&!pending)pending=requestAnimationFrame(paintStudio)}
window.addEventListener('resize',repaint);
function inspectItem(button){
  const id=button.dataset.id, wk=arsTab==='knives'?'knife':$('arsw').value;
  const skin=arsTab==='skins'?id:mySkin('knife');
  exhibit=wk==='knife'?MDL.buildKnife(arsTab==='knives'?id:inv.knife,skin):MDL.buildGun(MODEL_OF[wk],skin,inv.st[wk]);
  const bounds=new THREE.Box3().setFromObject(exhibit),size=bounds.getSize(new THREE.Vector3());
  center=bounds.getCenter(new THREE.Vector3());distance=Math.max(size.z*1.43,size.y*2.7);
  az=.32;elevation=.19;zoom=1;
  studio.querySelector('strong').textContent=arsTab==='knives'?KNIVES[id].name:(wk==='knife'?KNIVES[inv.knife].name:WEAPONS[wk].name)+' · '+SKINS[id].name;
  prevScene.add(exhibit);studio.querySelector('section').append(prevR.domElement);studio.showModal();paintStudio();
}
studio.querySelector('header button').onclick=()=>studio.close();
studio.querySelectorAll('footer button').forEach((b,i)=>b.onclick=()=>{zoom=THREE.MathUtils.clamp(zoom*(i?1.2:1/1.2),.7,2.4);repaint()});
studio.onclose=()=>{
  prevScene.remove(exhibit);exhibit.traverse(o=>o.geometry?.dispose());exhibit=null;drag=null;
  prevR.domElement.remove();prevR.setSize(416,240);prevCam.aspect=416/240;prevCam.updateProjectionMatrix();
};
const turntable=studio.querySelector('section');
turntable.onpointerdown=e=>{drag=e;turntable.setPointerCapture(e.pointerId)};
turntable.onlostpointercapture=()=>drag=null;
turntable.onpointermove=e=>{
  if(!drag)return;
  az+=(e.clientX-drag.clientX)*.012;
  elevation=THREE.MathUtils.clamp(elevation+(e.clientY-drag.clientY)*.01,-1.48,1.48);
  drag=e;repaint();
};
$('arsgrid').addEventListener('click',e=>{
  const view=e.target.closest('.inspect');
  if(view)inspectItem(view.closest('.acard').querySelector('[data-id]'));
});

let arsTab = 'knives';
function openArsenal() { $('menu').classList.add('hidden'); $('arsenal').classList.remove('hidden'); renderArsenal(); }
function closeArsenal() { if (caseBusy) return; $('arsenal').classList.add('hidden'); $('menu').classList.remove('hidden'); $('menucoins').textContent = inv.coins; }
$('arsbtn').onclick = openArsenal; $('arsclose').onclick = closeArsenal;
$('menucoins').textContent = inv.coins;
document.querySelectorAll('#arsenal .tab').forEach(b => b.onclick = () => { if (caseBusy) return; arsTab = b.dataset.t; document.querySelectorAll('#arsenal .tab').forEach(x => x.classList.toggle('on', x === b)); renderArsenal(); });
const GUNS_SK = SKINNABLE.filter(k => k !== 'knife');
function fillArsW() {
  const list = arsTab === 'stickers' ? GUNS_SK : SKINNABLE, cur = $('arsw').value;
  $('arsw').innerHTML = list.map(k => `<option value="${k}">${k === 'knife' ? 'Нож (' + KNIVES[inv.knife].name + ')' : WEAPONS[k].name}</option>`).join('');
  $('arsw').value = list.includes(cur) ? cur : 'rifle';
}
$('arsw').onchange = renderArsenal;
const gunPrev = (wk, skin, st) => preview('s:' + wk + ':' + skin + ':' + (wk === 'knife' ? inv.knife : '') + ':' + (st || ''), () => wk === 'knife' ? MDL.buildKnife(inv.knife, skin) : MDL.buildGun(MODEL_OF[wk], skin, st));
const charPrev = (team, look) => preview('c:' + team + ':' + look, () => { const c = MDL.makeChar(team, 1, look); c.remove(c.userData.marker); c.rotation.y = Math.PI + .45; return c; }, true);
const card = (img, title, note, btn, cls = '') => `<div class="acard${cls}">${arsTab==='knives'||arsTab==='skins'?'<button class="inspect" aria-label="Осмотр модели"><img src="'+img+'" alt=""></button>':'<img src="'+img+'" alt="">'}${title}<span class="note">${note}</span>${btn}</div>`;
const abtn = (act, id, label, dis, ghost) => `<button class="btn${ghost ? ' ghost' : ''}" data-act="${act}" data-id="${id}" ${dis ? 'disabled' : ''}>${label}</button>`;
function renderArsenal() {
  $('arscoins').textContent = inv.coins; $('menucoins').textContent = inv.coins;
  $('arsweap').classList.toggle('hidden', arsTab !== 'skins' && arsTab !== 'stickers');
  if (arsTab === 'skins' || arsTab === 'stickers') fillArsW();
  const grid = $('arsgrid'); let html = ''; grid.className = '';
  if (arsTab === 'knives') {
    for (const [id, k] of Object.entries(KNIVES)) {
      const own = inv.knives.includes(id), eq = inv.knife === id;
      const img = preview('k:' + id + ':' + mySkin('knife'), () => MDL.buildKnife(id, mySkin('knife')));
      html += card(img, `<b>${k.name}</b>`, own ? (eq ? 'Выбран' : 'Куплен') : k.price + ' кр.', abtn(own ? 'eqk' : 'buyk', id, eq ? 'Выбран' : own ? 'Взять' : 'Купить', eq || (!own && inv.coins < k.price), own), eq ? ' eq' : '');
    }
  } else if (arsTab === 'skins') {
    const wk = $('arsw').value;
    for (const [id, sk] of Object.entries(SKINS)) {
      const own = id === 'none' || inv.owned[wk + ':' + id], eq = mySkin(wk) === id;
      html += card(gunPrev(wk, id, inv.st[wk]), `<b class="t${sk.tier}">${sk.name}</b>`, own ? (eq ? 'Надет' : 'Куплен') : sk.price + ' кр.', abtn(own ? 'eqs' : 'buys', id, eq ? 'Надет' : own ? 'Надеть' : 'Купить', eq || (!own && inv.coins < sk.price), own), eq ? ' eq' : '');
    }
  } else if (arsTab === 'stickers') {
    const wk = $('arsw').value, cur = inv.st[wk] || '';
    html += card(gunPrev(wk, mySkin(wk), ''), '<b>Без наклейки</b>', cur ? '' : 'Выбрано', abtn('eqst', '', cur ? 'Снять' : 'Выбрано', !cur, true), cur ? '' : ' eq');
    for (const [id, st] of Object.entries(STICKERS)) {
      const own = !!inv.stk[id], eq = cur === id;
      html += card(MDL.stickerTex(id).image.toDataURL(), `<b>${st.name}</b>`, own ? (eq ? 'Наклеена' : 'Куплена — можно клеить на любое оружие') : st.price + ' кр.', abtn(own ? 'eqst' : 'buyst', id, eq ? 'Наклеена' : own ? 'Наклеить' : 'Купить', eq || (!own && inv.coins < st.price), own), (eq ? ' eq' : '') + ' stk');
    }
  } else if (arsTab === 'cases') {
    grid.className = 'cases';
    for (const [id, c] of Object.entries(CASES)) {
      const t = Object.entries(c.tiers).map(([tr, w]) => `<span class="t${tr}">${TIER_NAMES[tr]} ${w}%</span>`).join(' · ');
      html += `<div class="acard casecard" style="--cc:${c.color}"><div class="caseimg">${caseSvg(c.color)}</div><b>${c.name}</b><span class="note">${c.knife >= 1 ? 'Гарантированный нож' : t + (c.knife ? ` · <span class="t5">нож ${Math.round(c.knife * 100)}%</span>` : '')}</span><span class="note">Повтор возвращает часть цены кредитами.</span>
        ${abtn('case', id, 'Открыть · ' + c.price + ' кр.', inv.coins < c.price)}</div>`;
    }
  } else if (arsTab === 'looks') {
    for (const team of [0, 1]) {
      html += `<h4 class="lookh t${team}">${TEAM_NAMES[team]}</h4>`;
      const cur = inv.look[team];
      html += card(charPrev(team, -1), '<b>Случайный</b>', 'Каждый матч по-разному', abtn('eql', team + ':-1', cur === -1 ? 'Выбран' : 'Выбрать', cur === -1, true), cur === -1 ? ' eq look' : ' look');
      MDL.LOOKS[team].forEach((l, i) => {
        const own = !l.price || inv.looks[team + ':' + i], eq = cur === i;
        html += card(charPrev(team, i), `<b>${l.name}</b>`, own ? (eq ? 'Выбран' : 'Доступен') : l.price + ' кр.', abtn(own ? 'eql' : 'buyl', team + ':' + i, eq ? 'Выбран' : own ? 'Выбрать' : 'Купить', eq || (!own && inv.coins < l.price), own), (eq ? ' eq' : '') + ' look');
      });
    }
  }
  grid.innerHTML = html;
}
$('arsgrid').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled || caseBusy) return;
  const id = b.dataset.id, act = b.dataset.act, wk = $('arsw').value;
  const pay = pr => { if (inv.coins < pr) return false; inv.coins -= pr; return true; };
  if (act === 'buyk') { if (!pay(KNIVES[id].price)) return; inv.knives.push(id); inv.knife = id; }
  else if (act === 'eqk') inv.knife = id;
  else if (act === 'buys') { if (!pay(SKINS[id].price)) return; inv.owned[wk + ':' + id] = true; inv.eq[wk] = id; }
  else if (act === 'eqs') { if (id === 'none') delete inv.eq[wk]; else inv.eq[wk] = id; }
  else if (act === 'buyst') { if (!pay(STICKERS[id].price)) return; inv.stk[id] = true; inv.st[wk] = id; }
  else if (act === 'eqst') { if (id) inv.st[wk] = id; else delete inv.st[wk]; }
  else if (act === 'buyl' || act === 'eql') {
    const [t, i] = id.split(':').map(Number);
    if (act === 'buyl') { if (!pay(MDL.LOOKS[t][i].price)) return; inv.looks[id] = true; }
    inv.look[t] = i;
  }
  else if (act === 'case') { openCase(id); return; }
  saveInv(); SND.initAudio(); SND.beep(act.startsWith('buy') ? 900 : 600, .06, .12, 'triangle');
  renderArsenal();
});

// ---- Кейсы ----
const TIER_NAMES = { 1: 'обычный', 2: 'редкий', 3: 'особый', 4: 'легендарный', 5: 'нож' };
const caseSvg = col => `<svg viewBox="0 0 120 80" width="100%" height="100%"><rect x="10" y="18" width="100" height="56" rx="6" fill="${col}" stroke="#0008" stroke-width="3"/><rect x="10" y="18" width="100" height="16" rx="6" fill="#0003"/><rect x="48" y="10" width="24" height="12" rx="3" fill="none" stroke="#2a241c" stroke-width="5"/><rect x="52" y="40" width="16" height="12" rx="2" fill="#e8d27a" stroke="#0006" stroke-width="2"/><path d="M22 60h76" stroke="#0004" stroke-width="3"/></svg>`;
let caseBusy = false;
function rollItem(c) {
  if (Math.random() < c.knife) { const ks = Object.keys(KNIVES).filter(k => k !== 'tactical'); return { kind: 'knife', id: ks[Math.random() * ks.length | 0], tier: 5 }; }
  let r = Math.random() * 100, tier = 1;
  for (const [t, w] of Object.entries(c.tiers)) { if ((r -= w) < 0) { tier = +t; break; } tier = +t; }
  const ids = Object.keys(SKINS).filter(k => SKINS[k].tier === tier);
  return { kind: 'skin', id: ids[Math.random() * ids.length | 0], wk: GUNS_SK[Math.random() * GUNS_SK.length | 0], tier };
}
const itemImg = it => it.kind === 'knife' ? preview('k:' + it.id + ':none', () => MDL.buildKnife(it.id, 'none')) : gunPrev(it.wk, it.id, '');
const itemName = it => it.kind === 'knife' ? KNIVES[it.id].name : WEAPONS[it.wk].short + ' · ' + SKINS[it.id].name;
function openCase(cid) {
  const c = CASES[cid]; if (caseBusy || inv.coins < c.price) return;
  inv.coins -= c.price; saveInv(); SND.initAudio(); caseBusy = true;
  const win = rollItem(c), N = 44, WIN_AT = 38;
  const filler = Array.from({ length: 12 }, () => rollItem(cid === 'blade' ? CASES.elite : c));
  const items = Array.from({ length: N }, (_, i) => i === WIN_AT ? win : filler[(i * 7 + 3) % filler.length]);
  const box = $('caseroll'); box.classList.remove('hidden');
  box.innerHTML = `<div class="cr"><h3>${c.name}</h3><div class="crwin"><div class="crline"></div><div class="strip">${items.map(it => `<div class="ci t${it.tier}"><img src="${itemImg(it)}" alt=""><span>${itemName(it)}</span></div>`).join('')}</div></div><div id="crres" class="crres"></div></div>`;
  const strip = box.querySelector('.strip'), W = 132, view = box.querySelector('.crwin').clientWidth;
  const target = WIN_AT * W + W / 2 - view / 2 + (Math.random() - .5) * (W * .7);
  strip.style.transform = 'translateX(0)';
  let last = 0, done = false;
  const tick = () => {
    if (done) return;
    const m = new DOMMatrix(getComputedStyle(strip).transform), x = -m.m41, n = Math.floor((x + view / 2) / W);
    if (n !== last) { last = n; SND.caseTick(); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(() => { strip.style.transition = 'transform 5.6s cubic-bezier(.1,.7,.12,1)'; strip.style.transform = `translateX(${-target}px)`; requestAnimationFrame(tick); });
  setTimeout(() => {
    done = true;
    let note;
    if (win.kind === 'knife') {
      if (inv.knives.includes(win.id)) { const back = Math.round(KNIVES[win.id].price * .5); inv.coins += back; note = `Этот нож у вас уже есть — возвращено ${back} кр.`; }
      else { inv.knives.push(win.id); inv.knife = win.id; note = 'Нож добавлен и выбран.'; }
    } else {
      const key = win.wk + ':' + win.id;
      if (inv.owned[key]) { const back = Math.round(SKINS[win.id].price * .4); inv.coins += back; note = `Такой скин уже есть — возвращено ${back} кр.`; }
      else { inv.owned[key] = true; inv.eq[win.wk] = win.id; note = 'Скин добавлен и надет.'; }
    }
    saveInv(); SND.caseWin(win.tier >= 4 ? 2 : win.tier >= 3 ? 1 : 0);
    box.querySelectorAll('.ci')[WIN_AT].classList.add('won');
    $('crres').innerHTML = `<b class="t${win.tier}">${itemName(win)}</b><span class="note">${TIER_NAMES[win.tier]} · ${note}</span><div class="row2"><button class="btn ghost" id="crok">Забрать</button><button class="btn" id="cragain" ${inv.coins < c.price ? 'disabled' : ''}>Ещё раз · ${c.price} кр.</button></div>`;
    caseBusy = false;
    $('crok').onclick = () => { box.classList.add('hidden'); renderArsenal(); };
    $('cragain').onclick = () => { box.classList.add('hidden'); openCase(cid); renderArsenal(); };
    $('arscoins').textContent = inv.coins;
  }, 5900);
}

// ---- Профиль: звание, задания, статистика, рекорды ----
const MODE_SHORT = m => (MODES[m] && MODES[m].short) || m;
function renderProfile() {
  const P = PROG.state(), r = PROG.rankOf(), a = PROG.rankXP(r), b = PROG.rankXP(Math.min(PROG.RANKS.length - 1, r + 1)), st = P.st;
  const pct = r >= PROG.RANKS.length - 1 ? 100 : Math.round((P.xp - a) / Math.max(1, b - a) * 100);
  const kd = ((st.kills || 0) / Math.max(1, st.deaths || 0)).toFixed(2), hsp = Math.round((st.heads || 0) / Math.max(1, st.kills || 0) * 100);
  const fav = Object.entries(P.wk).sort((x, y) => y[1] - x[1])[0];
  const h = Math.floor(PROG.msUntilReset() / 3600000), mi = Math.floor(PROG.msUntilReset() / 60000) % 60;
  const stat = [['Матчей', st.matches || 0], ['Побед', st.wins || 0], ['Убийств', st.kills || 0], ['Смертей', st.deaths || 0], ['У/С', kd], ['В голову', hsp + '%'], ['Раундов выиграно', st.rounds || 0], ['Бомб заложено', st.plants || 0], ['Бомб обезврежено', st.defuses || 0], ['Лучший матч', (P.best.kills || 0) + ' убийств'], ['Рекорд стрельбища', P.best.training ? P.best.training.hits + ' попаданий, точность ' + P.best.training.acc + '%' : '—'], ['Любимое оружие', fav ? (fav[0] === 'knife' ? 'Нож' : (WEAPONS[fav[0]] ? WEAPONS[fav[0]].name : fav[0])) + ' (' + fav[1] + ')' : '—']];
  $('profbody').innerHTML = `
    <div class="prank">${PROG.rankIcon(r, 64)}<div><b>${esc(myName())}</b><div>${PROG.rankName(r)}</div><div class="xpbar"><i style="width:${pct}%"></i></div><span class="note">${r >= PROG.RANKS.length - 1 ? 'Высшее звание' : `${P.xp - a} / ${b - a} опыта до звания «${PROG.rankName(r + 1)}»`}</span></div></div>
    <h4>Задания дня <span class="note">обновятся через ${h} ч ${mi} мин</span></h4>
    ${PROG.quests().map(q => `<div class="quest${q.done ? ' done' : ''}"><span>${q.done ? '✔ ' : ''}${q.t}</span><span class="note">${q.p} / ${q.n} · +${q.r} кр.</span><div class="xpbar"><i style="width:${Math.round(q.p / q.n * 100)}%"></i></div></div>`).join('')}
    <h4>Статистика</h4><div class="pstats">${stat.map(([k, v]) => `<div><span class="note">${k}</span><b>${v}</b></div>`).join('')}</div>
    <h4>Лучшие матчи на этом устройстве</h4>
    ${P.rec.length ? `<table class="rec"><tr><th>#</th><th>Режим</th><th>Карта</th><th>У</th><th>Г</th><th>С</th><th></th></tr>${P.rec.map((x, i) => `<tr><td>${i + 1}</td><td>${MODE_SHORT(x.mode)}</td><td>${MAPS[x.map] ? MAPS[x.map].name : x.map || ''}</td><td>${x.k}</td><td>${x.h}</td><td>${x.d}</td><td>${x.won ? '<span class="good">победа</span>' : ''}</td></tr>`).join('')}</table>` : '<p class="note">Сыграйте матч — здесь появятся рекорды.</p>'}`;
}
$('profbtn').onclick = () => { $('menu').classList.add('hidden'); $('profile').classList.remove('hidden'); renderProfile(); };
$('profclose').onclick = () => { $('profile').classList.add('hidden'); $('menu').classList.remove('hidden'); };

// ---------------- Сенсорное управление ----------------
const T = { jx: 0, jy: 0, crouch: false, use: false, ptrs: new Map() };
function toggleQC() {
  const m = $('qcmenu'); if (!m.classList.contains('hidden')) { m.classList.add('hidden'); return; }
  m.innerHTML = QC.map((t, i) => `<button data-q="${i}"><kbd>${(i + 1) % 10}</kbd>${t}</button>`).join(''); m.classList.remove('hidden');
}
$('qcmenu').addEventListener('pointerdown', e => { const b = e.target.closest('[data-q]'); if (b) { e.preventDefault(); e.stopPropagation(); sendQC(+b.dataset.q); } });
if (TOUCH) {
  $('keyscard').innerHTML = '<h3>Управление на телефоне</h3><div class="keys"><span><kbd>Левая часть</kbd></span><span>джойстик — движение</span><span><kbd>Правая часть</kbd></span><span>ведите пальцем — обзор</span><span><kbd>Огонь</kbd></span><span>стрельба; палец на кнопке тоже поворачивает обзор</span><span><kbd>Панель внизу</kbd></span><span>свайп влево / вправо — сменить оружие (основное → пистолет → нож); можно и тапнуть по иконке</span><span><kbd>Гранаты</kbd></span><span>отдельная кнопка; тап ещё раз или по типу — другая граната</span><span><kbd>◎</kbd> <kbd>R</kbd></span><span>оптика (у ножа — сильный удар) / перезарядка</span><span><kbd>$</kbd> <kbd>Счёт</kbd></span><span>магазин / таблица</span></div><p class="note" style="margin:10px 0 0">Держите устройство горизонтально. Игра откроется на весь экран.</p><button class="btn ghost" id="editbtn" style="width:100%;margin-top:12px">Настроить кнопки</button>';
  $('editbtn').onclick = () => openEditor(); $('editbtn2').classList.remove('hidden'); $('editbtn2').onclick = () => openEditor();
  document.querySelector('.menu').prepend(document.querySelector('.menu > .card'));
  const layer = $('touch'), joyb = $('joyb'), joyk = $('joyk');
  const lookSens = () => .0055 * settings.sens * (L.scoped ? .3 : 1) * aimFriction();
  layer.addEventListener('pointerdown', e => {
    if (!inGame || paused) return;
    e.preventDefault(); SND.initAudio();
    const btn = e.target.closest('[data-a]'), a = btn && btn.dataset.a;
    try { layer.setPointerCapture(e.pointerId); } catch (er) {}
    if (e.target.closest('#tSlots')) { T.ptrs.set(e.pointerId, { r: 'swipe', x0: e.clientX, a }); return; }
    if (a === 'use') { T.ptrs.set(e.pointerId, { r: 'use' }); T.use = true; btn.classList.add('on'); return; }
    if (a === 'fire') { T.ptrs.set(e.pointerId, { r: 'look', x: e.clientX, y: e.clientY, fire: true }); mouseDown = true; L.clicked = true; btn.classList.add('on'); return; }
    if (a) { btn.classList.add('on'); setTimeout(() => btn.classList.remove('on'), 150); touchAct(a); return; }
    if (e.clientX < innerWidth * .45 && ![...T.ptrs.values()].some(p => p.r === 'joy')) {
      if (TL.joyFixed) {
        const h = ctrlPos('joy');
        T.ptrs.set(e.pointerId, { r: 'joy', x: h.x, y: h.y }); joyMove(e.clientX - h.x, e.clientY - h.y);
      } else {
        T.ptrs.set(e.pointerId, { r: 'joy', x: e.clientX, y: e.clientY });
        joyb.style.left = e.clientX + 'px'; joyb.style.top = e.clientY + 'px'; joyk.style.transform = '';
      }
      joyb.classList.add('on');
    } else {
      T.ptrs.set(e.pointerId, { r: 'look', x: e.clientX, y: e.clientY });
      if (me() && !me().alive) L.clicked = true;
    }
  }, { passive: false });
  layer.addEventListener('pointermove', e => {
    const p = T.ptrs.get(e.pointerId); if (!p) return; e.preventDefault();
    if (p.r === 'joy') joyMove(e.clientX - p.x, e.clientY - p.y);
    else if (p.r === 'swipe') carSet(Math.max(-90, Math.min(90, (e.clientX - p.x0) * .8)), false);
    else if (p.r === 'look') {
      const s = lookSens();
      L.yaw -= (e.clientX - p.x) * s; L.pitch = Math.max(-1.5, Math.min(1.5, L.pitch - (e.clientY - p.y) * s));
      p.x = e.clientX; p.y = e.clientY;
    }
  }, { passive: false });
  const up = e => {
    const p = T.ptrs.get(e.pointerId); if (!p) return; T.ptrs.delete(e.pointerId);
    if (p.r === 'swipe') {
      const dx = e.clientX - p.x0;
      if (Math.abs(dx) > 22) swipeSlot(dx < 0 ? 1 : -1);      // свайп влево — следующее оружие
      else if (p.a && p.a === 'slot:' + L.cur) { const now = performance.now(); if (now - (T.lastTap || 0) < 400) startInspect(); T.lastTap = now; }   // двойной тап — осмотр
      else if (p.a && p.a.startsWith('slot:')) touchAct(p.a);  // простой тап по иконке тоже работает
      renderSlots.last = null; renderSlots(); carSet(0, true);
    }
    if (p.r === 'use') { T.use = [...T.ptrs.values()].some(q => q.r === 'use'); if (!T.use) $('tUse').classList.remove('on'); }
    if (p.r === 'joy') { T.jx = T.jy = 0; joyb.classList.remove('on'); joyk.style.transform = ''; if (TL.joyFixed) applyLayout(); }
    if (p.fire) { mouseDown = [...T.ptrs.values()].some(q => q.fire); $('tFire').classList.remove('on'); }
  };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  addEventListener('contextmenu', e => e.preventDefault());
}
function joyMove(dx, dy) {
  const R = ctrlSize('joy') * .46, d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  T.jx = dx / R; T.jy = dy / R; if (Math.hypot(T.jx, T.jy) < .15) T.jx = T.jy = 0;
  $('joyk').style.transform = `translate(${dx}px,${dy}px)`;
}

// ---------------- Раскладка сенсорных кнопок + редактор ----------------
// Положение хранится в долях экрана (центр кнопки), размер — в пикселях, прозрачность 0.1–1.
const CTRL = {
  fire: { el: 'tFire', name: 'Огонь', r: 69, b: 113, s: 86 },
  jump: { el: 'tJump', name: 'Прыжок', r: 157, b: 59, s: 58 },
  crouch: { el: 'tCr', name: 'Присед', r: 157, b: 129, s: 58 },
  reload: { el: 'tRel', name: 'Перезарядка', r: 60, b: 192, s: 48 },
  nade: { el: 'tNade', name: 'Гранаты', r: 124, b: 196, s: 56 },
  slots: { el: 'tSlots', name: 'Панель оружия', cx: true, b: 40, s: 50 },
  scope: { el: 'tScope', name: 'Оптика / сильный удар ножом', r: 188, b: 192, s: 48 },
  use: { el: 'tUse', name: 'Бомба: заложить / обезвредить', r: 62, b: 250, s: 52 },
  qc: { el: 'tQC', name: 'Быстрые команды', l: 175, t: 30, s: 40 },
  top: { el: 'tTop', name: 'Пауза / счёт / магазин', r: 84, t: 30, s: 44 },
  joy: { el: 'joyb', name: 'Джойстик (место — для фиксированного)', l: 150, b: 140, s: 120 },
};
const TL = Object.assign({ joyFixed: false, c: {} }, store.get('touchLayout', {}));
if (!TL.c || typeof TL.c !== 'object') TL.c = {};
let safe = { t: 0, r: 0, b: 0, l: 0 };
function readSafe() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.appendChild(d); const c = getComputedStyle(d);
  safe = { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 };
  d.remove();
}
// Масштаб «по умолчанию»: на планшетах кнопки крупнее
const uiScale = () => Math.max(1, Math.min(1.45, Math.min(innerWidth, innerHeight) / 430));
function defPos(k) {
  const c = CTRL[k], s = uiScale(), W = innerWidth, H = innerHeight;
  const x = c.cx ? W / 2 : c.l != null ? safe.l + c.l * s : W - safe.r - c.r * s;
  const y = c.t != null ? safe.t + c.t * s : H - safe.b - c.b * s;
  return { x: x / W, y: y / H };
}
function ctrlSize(k) { const v = TL.c[k]; return v && v.s ? v.s : Math.round(CTRL[k].s * uiScale()); }
function ctrlOp(k) { const v = TL.c[k]; return v && v.o ? v.o : 1; }
function ctrlPos(k) {
  const v = TL.c[k], f = v && v.x != null ? v : defPos(k);
  const sz = ctrlSize(k), half = k === 'top' ? sz * 1.7 : k === 'slots' ? sz * 2.7 : sz / 2;
  return { x: Math.max(half, Math.min(innerWidth - half, f.x * innerWidth)), y: Math.max(sz / 2, Math.min(innerHeight - sz / 2, f.y * innerHeight)) };
}
function applyLayout() {
  if (!TOUCH) return;
  readSafe();
  for (const k in CTRL) {
    const el = $(CTRL[k].el), s = ctrlSize(k), p = ctrlPos(k);
    el.style.opacity = ctrlOp(k);
    if (k === 'joy') {
      if (T.ptrs && [...T.ptrs.values()].some(q => q.r === 'joy') && !TL.joyFixed) continue;
      el.style.width = el.style.height = s + 'px'; el.style.margin = (-s / 2) + 'px 0 0 ' + (-s / 2) + 'px';
      const ks = Math.round(s * .43); $('joyk').style.width = $('joyk').style.height = ks + 'px'; $('joyk').style.margin = (-ks / 2) + 'px';
      el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
      el.classList.toggle('fix', !!TL.joyFixed);
      continue;
    }
    el.style.left = p.x + 'px'; el.style.top = p.y + 'px'; el.style.right = el.style.bottom = 'auto';
    if (k === 'slots') { el.style.setProperty('--s', s + 'px'); continue; }
    if (k === 'top') {
      for (const b of el.children) { b.style.width = b.style.height = s + 'px'; b.style.fontSize = Math.round(s * .3) + 'px'; }
      el.style.gap = Math.round(s * .18) + 'px';
    } else {
      el.style.width = el.style.height = s + 'px'; el.style.margin = (-s / 2) + 'px 0 0 ' + (-s / 2) + 'px';
      el.style.fontSize = Math.round(s * (el.textContent.length > 2 ? .19 : .38)) + 'px';
    }
  }
}
function saveLayout() { store.set('touchLayout', TL); }

let editing = false, eSel = null, eDrag = null, eFromPause = false;
function openEditor() {
  editing = true; eFromPause = inGame && !$('pause').classList.contains('hidden');
  $('pause').classList.add('hidden'); $('menu').classList.add('hidden');
  document.body.classList.add('touch', 'tedit'); $('touch').classList.remove('hidden'); $('tedit').classList.remove('hidden');
  if (!$('tSlots').children.length) $('tSlots').innerHTML = '<div class="car">' + [['rifle', 'Основное'], ['pistol', 'Пистолет'], ['knife', 'Нож']].map(([k, n], i) => `<div class="ws${i === 1 ? ' on' : ''}">${svgIcon(k)}<b>${n}</b></div>`).join('') + '</div>';
  selectCtrl(null); $('tejoy').textContent = 'Джойстик: ' + (TL.joyFixed ? 'фиксированный' : 'плавающий');
  applyLayout();
}
function closeEditor() {
  editing = false; saveLayout(); selectCtrl(null);
  document.body.classList.remove('tedit'); $('tedit').classList.add('hidden');
  if (inGame) { if (eFromPause) $('pause').classList.remove('hidden'); }
  else { $('touch').classList.add('hidden'); document.body.classList.remove('touch'); $('menu').classList.remove('hidden'); }
  applyLayout();
}
function selectCtrl(k) {
  eSel = k;
  document.querySelectorAll('#touch [data-k]').forEach(e => e.classList.toggle('sel', e.dataset.k === k));
  const on = !!k; $('tesize').disabled = $('teop').disabled = !on;
  $('tename').textContent = on ? CTRL[k].name : 'Нажмите на кнопку, чтобы выбрать';
  if (on) { $('tesize').value = ctrlSize(k); $('teop').value = Math.round((1 - ctrlOp(k)) * 100); }
  $('tesv').textContent = on ? ctrlSize(k) + ' px' : '—'; $('teov').textContent = on ? Math.round((1 - ctrlOp(k)) * 100) + '%' : '—';
}
function editCtrl(k, patch) {
  const cur = TL.c[k] || {}, p = cur.x != null ? { x: cur.x, y: cur.y } : defPos(k);
  TL.c[k] = Object.assign({ x: p.x, y: p.y, s: ctrlSize(k), o: ctrlOp(k) }, cur, patch);
  applyLayout();
}
if (TOUCH) {
  const layer = $('touch');
  layer.addEventListener('pointerdown', e => {
    if (!editing) return; e.preventDefault(); e.stopImmediatePropagation();
    const el = e.target.closest('[data-k]');
    if (!el) { selectCtrl(null); return; }
    const k = el.dataset.k, p = ctrlPos(k); selectCtrl(k);
    eDrag = { id: e.pointerId, k, dx: e.clientX - p.x, dy: e.clientY - p.y };
    try { layer.setPointerCapture(e.pointerId); } catch (er) {}
  }, { passive: false, capture: true });
  layer.addEventListener('pointermove', e => {
    if (!editing || !eDrag || eDrag.id !== e.pointerId) return; e.preventDefault(); e.stopImmediatePropagation();
    editCtrl(eDrag.k, { x: Math.max(0, Math.min(1, (e.clientX - eDrag.dx) / innerWidth)), y: Math.max(0, Math.min(1, (e.clientY - eDrag.dy) / innerHeight)) });
  }, { passive: false, capture: true });
  const eUp = e => { if (eDrag && eDrag.id === e.pointerId) { eDrag = null; saveLayout(); } };
  layer.addEventListener('pointerup', eUp, true); layer.addEventListener('pointercancel', eUp, true);
  $('tesize').oninput = () => { if (eSel) { editCtrl(eSel, { s: +$('tesize').value }); $('tesv').textContent = $('tesize').value + ' px'; } };
  $('teop').oninput = () => { if (eSel) { editCtrl(eSel, { o: 1 - $('teop').value / 100 }); $('teov').textContent = $('teop').value + '%'; } };
  $('tesize').onchange = $('teop').onchange = saveLayout;
  $('tejoy').onclick = () => { TL.joyFixed = !TL.joyFixed; $('tejoy').textContent = 'Джойстик: ' + (TL.joyFixed ? 'фиксированный' : 'плавающий'); saveLayout(); applyLayout(); };
  $('tereset').onclick = () => { if (!confirm('Вернуть все кнопки на места по умолчанию?')) return; TL.c = {}; TL.joyFixed = false; saveLayout(); $('tejoy').textContent = 'Джойстик: плавающий'; selectCtrl(null); applyLayout(); };
  $('tedone').onclick = closeEditor;
  $('temove').onclick = () => $('tedit').classList.toggle('low');
  const tabletCheck = () => document.body.classList.toggle('tablet', Math.min(innerWidth, innerHeight) >= 600);
  addEventListener('resize', () => { tabletCheck(); applyLayout(); });
  addEventListener('orientationchange', () => setTimeout(() => { tabletCheck(); applyLayout(); }, 300));
  tabletCheck(); applyLayout();
}

function touchAct(a) {
  if (a === 'jump') jump();
  else if (a === 'crouch') { T.crouch = !T.crouch; $('tCr').classList.toggle('lit', T.crouch); }
  else if (a === 'reload') startReload();
  else if (a === 'swap') switchW(L.cur === 'primary' ? 'pistol' : 'primary');
  else if (a.startsWith('slot:')) switchW(a.slice(5));
  else if (a === 'nade') switchW('nade');
  else if (a === 'qc') toggleQC();
  else if (a.startsWith('nt:')) { const t = a.slice(3); if (nadeCount(t) > 0) { if (L.cur !== 'nade') { L.nt = t; switchW('nade'); } else if (L.nt !== t) { L.nt = t; L.swap = .25; L.throwT = 0; } } }
  else if (a === 'scope') { if (curW() === 'knife') L.heavyReq = true; else if (WEAPONS[curW()].zoom) L.scoped = !L.scoped; }
  else if (a === 'buy') toggleBuy();
  else if (a === 'board') { const b = $('board'); b.classList.toggle('hidden'); if (!b.classList.contains('hidden')) renderBoard(); }
  else if (a === 'pause') { paused = true; locked = false; $('pause').classList.remove('hidden'); $('pausenote').textContent = role === 'solo' ? 'Игра на паузе.' : 'Онлайн-игра не останавливается.'; }
}
// Лёгкая помощь в прицеливании на телефоне: у противника прицел «притормаживает»
function aimFriction() {
  const p = me(); if (!p) return 1;
  const ey = L.y + 1.62 - .47 * L.crH, d = dirOf(L.yaw, L.pitch);
  for (const q of S.players.values()) {
    if (!q.alive || q.team === p.team) continue;
    const x = (q.rx ?? q.x) - L.x, y = 1.2 - ey, z = (q.rz ?? q.z) - L.z, D = Math.hypot(x, y, z);
    if (D > 60) continue;
    const dot = (x * d[0] + y * d[1] + z * d[2]) / D;
    if (dot > Math.cos(Math.max(.035, .9 / D))) return .45;
  }
  return 1;
}

if (DEBUG) window.__dbg = { S, L, models, get game() { return game; }, keys, THREE, camera, setMouse: v => { mouseDown = v; L.clicked = v; }, hitMark };
