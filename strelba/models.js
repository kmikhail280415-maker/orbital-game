// 3D-модели: оружие, ножи, гранаты, руки и бойцы. Всё собирается из простых фигур в коде.
import * as THREE from './vendor/three.module.min.js';

// ---------- Материалы ----------
const std = (color, rough = .6, metal = .15, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra });
export const GM = {
  metal: std(0x425369, .31, .68), black: std(0x182130, .45, .32), polymer: std(0x334254, .68, .12), wood: std(0x7a4522, .65, 0),
  wood2: std(0x5a3418, .7, 0), steel: std(0xb9bec4, .28, .75), olive: std(0x4d5236, .8, .05), tan: std(0xa08a62, .8, .05),
  glass: std(0x1d3a52, .1, .4, { emissive: 0x0a1a26 }), red: new THREE.MeshBasicMaterial({ color: 0xff3020 }), brass: std(0xb08d3a, .35, .7),
  clear: std(0x9aa0a6, .2, .1, { transparent: true, opacity: .55 }), rubber: std(0x111111, .95, 0),
};

// ---------- Текстуры скинов ----------
const skinCache = new Map();
function canvasTex(draw, w = 256, h = 256) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function blobs(g, w, h, cols, n, r0, r1) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length]; g.beginPath();
    const x = Math.random() * w, y = Math.random() * h, r = r0 + Math.random() * (r1 - r0);
    for (let a = 0; a < 7; a += .6) { const rr = r * (.6 + Math.random() * .6); g.lineTo(x + Math.cos(a) * rr * 1.4, y + Math.sin(a) * rr); }
    g.fill();
  }
}
const SKIN_DRAW = {
  forest: (g, w, h) => { g.fillStyle = '#56603a'; g.fillRect(0, 0, w, h); blobs(g, w, h, ['#2f3a20', '#7a7c4c', '#1e2416', '#4a5530'], 46, 14, 34); },
  desert: (g, w, h) => { g.fillStyle = '#c4a978'; g.fillRect(0, 0, w, h); blobs(g, w, h, ['#9a7c4e', '#e2d0a6', '#7b5e3a'], 40, 14, 32); },
  urban: (g, w, h) => { g.fillStyle = '#8b8e92'; g.fillRect(0, 0, w, h); const c = ['#5d6064', '#b9bbbe', '#33363a', '#7a7d82']; for (let i = 0; i < 260; i++) { g.fillStyle = c[i % 4]; const s = 8 * (1 + (Math.random() * 3 | 0)); g.fillRect((Math.random() * 32 | 0) * 8, (Math.random() * 32 | 0) * 8, s, 8); } },
  arctic: (g, w, h) => { g.fillStyle = '#eef2f6'; g.fillRect(0, 0, w, h); blobs(g, w, h, ['#c1ccd6', '#9babbb', '#dfe6ec'], 34, 12, 30); },
  carbon: (g, w, h) => { g.fillStyle = '#141416'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) { g.fillStyle = ((x + y) / 8) % 2 ? '#2a2b2f' : '#1b1c1f'; g.fillRect(x, y, 8, 4); g.fillStyle = ((x + y) / 8) % 2 ? '#1b1c1f' : '#2a2b2f'; g.fillRect(x, y + 4, 8, 4); } },
  redline: (g, w, h) => { g.fillStyle = '#18181a'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = '#22252a'; g.fillRect(x, 0, 8, h); } g.fillStyle = '#c4161c'; for (let i = 0; i < 5; i++) { g.save(); g.translate(0, 40 + i * 48); g.rotate(-.18); g.fillRect(-20, 0, w + 40, 7 + (i % 2) * 6); g.restore(); } },
  ocean: (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b3a6e'); gr.addColorStop(1, '#1aa0c8'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(220,245,255,.75)'; g.lineWidth = 4; for (let y = 10; y < h; y += 26) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / 18 + y) * 7); g.stroke(); } },
  tiger: (g, w, h) => { g.fillStyle = '#e48a1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#16110c'; for (let i = 0; i < 18; i++) { const x = i * 15 + Math.random() * 8; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 22, h * .5, x - 4, h); g.lineTo(x + 7, h); g.quadraticCurveTo(x + 30, h * .5, x + 9, 0); g.fill(); } },
  sakura: (g, w, h) => { g.fillStyle = '#f5d3dd'; g.fillRect(0, 0, w, h); g.strokeStyle = '#4a2a20'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 200); g.bezierCurveTo(80, 150, 140, 220, 256, 90); g.stroke(); for (let i = 0; i < 45; i++) { const x = Math.random() * w, y = Math.random() * h; g.fillStyle = i % 3 ? '#ffffff' : '#e8789a'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.256) * 5, y + Math.sin(k * 1.256) * 5, 4, 0, 7); g.fill(); } g.fillStyle = '#f2c94c'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); } },
  neon: (g, w, h) => { g.fillStyle = '#1a0f2e'; g.fillRect(0, 0, w, h); g.lineWidth = 4; for (let i = 0; i < 14; i++) { g.strokeStyle = i % 2 ? '#39ff9c' : '#ff3ec8'; g.shadowColor = g.strokeStyle; g.shadowBlur = 10; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - .5) * 120; y += (Math.random() - .5) * 120; g.lineTo(x, y); } g.stroke(); } },
  flame: (g, w, h) => { g.fillStyle = '#121012'; g.fillRect(0, 0, w, h); for (const [c, s] of [['#b3200e', 1], ['#f06a12', .75], ['#ffd23a', .5]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h - (60 + Math.random() * 140) * s - (x % 32 ? 0 : 30 * s)); g.lineTo(w, h); g.fill(); } },
  gold: (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#b8872a'); gr.addColorStop(.35, '#ffe38a'); gr.addColorStop(.6, '#c9952e'); gr.addColorStop(1, '#fff0b0'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,80,10,.35)'; g.lineWidth = 1; for (let i = 0; i < 30; i++) { g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.lineTo(w, y + 30); g.stroke(); } },
};
export function skinMat(id) {
  if (!id || id === 'none' || !SKIN_DRAW[id]) return null;
  if (skinCache.has(id)) return skinCache.get(id);
  const map = canvasTex(SKIN_DRAW[id]); map.repeat.set(2, 2);
  const m = id === 'gold' ? std(0xffffff, .25, .55, { map, emissive: 0x2a1c00 }) : id === 'neon' ? std(0xffffff, .5, .1, { map, emissive: 0x1a0830 }) : std(0xffffff, id === 'carbon' ? .35 : .6, .15, { map });
  skinCache.set(id, m); return m;
}

// ---------- Помощники ----------
// Shared finishes for the first-person model, the loadout and the shop.
const finish = {
  alloy: std(0x67788d,.32,.66), copper:std(0xf9a142,.32,.58),
  dark:std(0x101928,.43,.36), enamel:std(0x35ebdb,.26,.25,{emissive:0x11766a}),
  ivory:std(0xe0e8e7,.36,.36), fabric:std(0x243243,.86,.04)
};
const grain = canvasTex((b,w,h)=>{
  let seed=43;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    seed=seed*16807%2147483647;
    const c=175+Math.floor(seed/2147483647*80);
    b.fillStyle='rgb('+c+','+c+','+c+')';b.fillRect(x,y,1,1);
  }
},128,128);
grain.repeat.set(3,3);
for(const m of [GM.polymer,GM.rubber,finish.fabric]){
  m.map=grain;m.bumpMap=grain;m.bumpScale=.00023;
}
GM.wood.map=GM.wood2.map=canvasTex((b,w,h)=>{
  b.fillStyle='#ffdcab';b.fillRect(0,0,w,h);
  for(let i=0;i<180;i++){
    b.strokeStyle=i%3?'#6e2e0e35':'#fbeedb68';b.beginPath();
    for(let x=0;x<=w;x+=4)b.lineTo(x,i*h/180+Math.sin(x*.053+i*.04)*5+Math.sin(i*7)*4);
    b.stroke();
  }
});
GM.wood.color.set(0xa66135);
const marks=new Map();
function stamp(model) {
  if(!marks.has(model)){
    const map=canvasTex(b=>{
      b.fillStyle='#142035';b.fillRect(0,0,512,96);
      b.fillStyle='#ffae43';b.fillRect(0,0,14,96);
      b.font='bold italic 53px Arial';b.fillText('L /',32,68);
      b.fillStyle='#e1eaf3';b.fillText(model.toUpperCase(),118,67,335);
      b.fillStyle='#4fe9d3';b.fillRect(475,24,9,48);
    },512,96);
    marks.set(model,std(0xffffff,.55,.16,{map}));
  }
  return marks.get(model);
}
function embellish(g,model) {
  const pistol=g.userData.hands.pistol,heavy=model==='deagle';
  const width=({deagle:.056,p90:.07,uzi:.06,g36:.058,svd:.052,sv98:.05,pkm:.066,mp5:.072,pump:.06,m4:.055,scar:.055})[model] || (pistol?.046:.056);
  const y=pistol?.032:0, z=pistol?-.041:0;
  for(const side of [-1,1]){
    const x=side*width/2;
    const label=new THREE.Mesh(new THREE.PlaneGeometry(pistol?.065:.096,pistol?.012:.018),stamp(model));
    label.rotation.y=side*Math.PI/2;label.position.set(x+side*.0016,y,z);g.add(label);
    B(g,finish.copper,.002,.003,pistol?.089:.14,x,y-.013,z);
    for(const offset of [-1,1]){
      const p=z+offset*(pistol?.041:.071);
      Cx(g,finish.alloy,pistol?.004:.006,.003,x,y,p,10);
      Cx(g,GM.black,pistol?.002:.003,.004,x,y,p,6);
    }
  }
  if(pistol){
    const top=heavy?.069:.057;
    B(g,finish.dark,.032,.032,.008,0,y,.069);
    B(g,finish.alloy,.035,.035,.004,0,y,.072);
    B(g,finish.dark,.029,.03,.005,0,y,.073);
    for(let j=-1;j<=1;j++)B(g,finish.copper,.003,.014,.002,j*.006,y,.076,0,0,-.29);
    for(const s of [-1,1]){
      B(g,finish.alloy,.004,.003,.118,s*.016,top,-.019);
      B(g,finish.dark,.009,.012,.012,s*.012,top+.006,.065);
      Cz(g,finish.enamel,.0025,.004,s*.012,top+.007,.072);
    }
    B(g,finish.copper,.012,.002,.048,0,top+.0002,-.043);
    B(g,finish.dark,.02,.003,.036,0,top+.0003,-.001);
    for(let i=0;i<4;i++)B(g,finish.alloy,.022,.002,.002,0,top+.002,.022+i*.008);
  }else{
    for(const s of [-1,1]){
      B(g,finish.alloy,.003,.007,.168,s*width*.48,.019,.008);
      for(let i=0;i<5;i++)B(g,finish.dark,.004,.017,.006,s*width*.5,.001,.087+i*.009,-.3);
    }
    if(['ak','aksu','saiga'].includes(model)){
      for(const s of [-1,1]) B(g,finish.alloy,.004,.006,.225,s*.016,.046,0);
      for(const s of [-1,1]) B(g,finish.enamel,.005,.006,.009,s*.012,.055,.115);
      B(g,GM.black,.036,.018,.022,0,.046,.115);
      for(let i=0;i<3;i++)B(g,finish.copper,.054,.006,.006,0,-.005,-.2-i*.017);
    }
  }
}
// The added bevels, badges and trim share one draw call per opaque material.
function batchParts(group){
  const groups=new Map();
  for(const o of group.children){
    if(!o.isMesh||o.material.transparent||Array.isArray(o.material))continue;
    if(!groups.has(o.material))groups.set(o.material,[]);
    groups.get(o.material).push(o);
  }
  for(const [material,parts] of groups){
    if(parts.length<2)continue;
    const indices=[],attrs={position:[],normal:[],uv:[]};
    for(const o of parts){
      o.updateMatrix();
      const geo=o.geometry.clone().applyMatrix4(o.matrix),base=attrs.position.length/3;
      for(const k in attrs)for(const v of geo.attributes[k].array)attrs[k].push(v);
      for(let j=0;j<(geo.index?.count??geo.attributes.position.count);j++)indices.push(base+(geo.index?geo.index.getX(j):j));
      group.remove(o);
    }
    const geo=new THREE.BufferGeometry();
    for(const k in attrs)geo.setAttribute(k,new THREE.Float32BufferAttribute(attrs[k],k==='uv'?2:3));
    geo.setIndex(indices);group.add(new THREE.Mesh(geo,material));
  }
}

function B(g, m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(uniformGeometry(w,h,d,true), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; }
function Cz(g, m, r, len, x, y, z, seg = 12, r2 = r) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; }   // ось вдоль -z: r — сзади, r2 — спереди
function Cy(g, m, r, len, x, y, z, seg = 12, r2 = r) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, seg), m); o.position.set(x, y, z); g.add(o); return o; }
function Cx(g, m, r, len, x, y, z, seg = 10) { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m); o.rotation.z = Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; }
function rail(g, m, len, x, y, z, w = .03) { B(g, m, w, .012, len, x, y, z); for (let i = 0; i < len / .022; i++) B(g, m, w + .008, .008, .01, x, y + .009, z - len / 2 + .011 + i * .022); }
// One continuous curved silhouette with recessed dark ribs.
function curvedMag(g,m,x,y,z,n=4,w=.04,segH=.05,d=.07,bend=.13){
  const height=segH*n*.94, sweep=height*bend*n*.56;
  const strip=(width,depth,offset,color,side,lo,hi)=>{
    const shape=new THREE.Shape();
    const pt=(t,edge)=>[sweep*t*t+offset+edge*width*.5,-height*t+edge*width*t*.32];
    shape.moveTo(...pt(lo,-1));
    for(let i=1;i<=12;i++)shape.lineTo(...pt(lo+(hi-lo)*i/12,-1));
    for(let i=12;i>=0;i--)shape.lineTo(...pt(lo+(hi-lo)*i/12,1));
    shape.closePath();
    const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelSegments:2,bevelThickness:.001,bevelSize:.001});
    geo.translate(0,0,-depth/2);
    const mesh=new THREE.Mesh(geo,color);
    mesh.rotation.y=Math.PI/2;mesh.position.set(x+side,y+segH,z);g.add(mesh);
  };
  strip(d,w,0,m,0,0,1);
  for(const side of [-1,1])for(const rib of [-.28,0,.28])strip(.005,.002,d*rib,GM.black,side*w*.5,.18,.9);
  strip(d+.004,w+.004,0,GM.black,0,.95,1.01);
}
function scope(g, M, len, r, x, y, z, turrets = true) {
  Cz(g, M.metal, r, len, x, y, z, 14);
  Cz(g, M.metal, r * 1.35, .07, x, y, z - len / 2 - .02, 14); Cz(g, M.metal, r * 1.25, .06, x, y, z + len / 2 + .02, 14);
  Cz(g,finish.copper,r*1.27,.008,x,y,z+len/2+.041,24);
  Cz(g,GM.black,r*1.26,.011,x,y,z+len/2+.05,24);
  Cz(g,GM.glass,r*1.08,.004,x,y,z+len/2+.056,32);
  for(let i=0;i<4;i++)Cz(g,finish.alloy,r*1.26,.003,x,y,z+len/2+i*.009,24);
  const lens = Cz(g, GM.glass, r * 1.2, .004, x, y, z - len / 2 - .056, 14); lens.rotation.x = Math.PI / 2;
  if (turrets) { Cy(g, M.metal, .016, .035, x, y + r + .012, z, 10); Cx(g, M.metal, .016, .05, x + r + .01, y, z); }
  B(g, M.black, .022, .03, .02, x, y - r - .01, z - len * .3); B(g, M.black, .022, .03, .02, x, y - r - .01, z + len * .3);
}

// ---------- Модели оружия (единицы — «вид от первого лица»; вперёд — по -z) ----------
// M = { body, furn, metal, black } ; возвращает группу с userData.tip (дуло) и hands (где держат руки)
const GUN = {
  glock(M, o = {}) {
    const g = new THREE.Group(), L = o.len || .21;
    B(g, M.body, .046, .05, L, 0, .032, -L / 2 + .07);
    for (let i = 0; i < 5; i++) B(g, M.black, .048, .042, .004, 0, .03, .055 - i * .009);
    B(g, M.furn, .042, .028, L * .9, 0, -.006, -L / 2 + .075);
    B(g, M.furn, .044, .135, .058, 0, -.085, .055, -.22);
    for (let i = 0; i < 4; i++) B(g, M.black, .046, .006, .05, 0, -.05 - i * .025, .05 + i * .006, -.22);
    B(g, M.furn, .012, .008, .055, 0, -.042, -.005); B(g, M.furn, .012, .03, .008, 0, -.03, -.03);
    B(g, M.black, .006, .022, .006, 0, -.03, .0);
    B(g, M.black, .01, .012, .012, 0, .063, -L + .08); B(g, M.black, .03, .012, .01, 0, .063, .065);
    Cz(g, M.black, .009, .012, 0, .032, -L + .066, 10);
    if (o.exposed) Cz(g, M.metal, .012, .05, 0, .018, -L + .05, 10);
    B(g, M.black, .046, .012, .06, 0, -.155, .073, -.22);
    g.userData.tip = new THREE.Vector3(0, .032, -L + .055); g.userData.hands = { r: [0, -.095, .07], l: [-.025, -.11, .06], pistol: true };
    return g;
  },
  beretta(M) { const g = GUN.glock({ ...M, body: M.body === GM.polymer ? GM.metal : M.body }, { len: .23, exposed: true }); return g; },
  fiveseven(M) { return GUN.glock(M, { len: .22 }); },
  deagle(M) {
    const g = new THREE.Group();
    B(g, M.body, .056, .066, .27, 0, .036, -.07); B(g, M.body, .02, .012, .25, 0, .074, -.075);
    for (let i = 0; i < 3; i++) B(g, M.black, .058, .01, .03, 0, .012, -.17 + i * .045, 0, 0, .3);
    for (let i = 0; i < 6; i++) B(g, M.black, .058, .048, .004, 0, .036, .04 - i * .008);
    B(g, M.furn, .05, .032, .2, 0, -.01, -.06);
    B(g, M.furn, .052, .145, .066, 0, -.09, .045, -.2);
    B(g, M.black, .014, .03, .06, 0, -.035, -.005);
    B(g, M.black, .012, .016, .012, 0, .088, -.19); B(g, M.black, .034, .014, .012, 0, .088, .055);
    Cz(g, M.black, .011, .01, 0, .036, -.205, 10);
    g.userData.tip = new THREE.Vector3(0, .036, -.21); g.userData.hands = { r: [0, -.1, .06], l: [-.028, -.115, .055], pistol: true };
    return g;
  },
  uzi(M) {
    const g = new THREE.Group();
    B(g, M.body, .06, .075, .26, 0, 0, -.05); B(g, M.black, .062, .012, .2, 0, .043, -.05);
    B(g, M.furn, .05, .16, .055, 0, -.11, .02);
    B(g, M.metal, .04, .08, .045, 0, -.22, .02);
    Cz(g, M.black, .012, .06, 0, -.004, -.2, 10);
    B(g, M.black, .012, .02, .012, 0, .055, -.16); B(g, M.black, .012, .02, .012, 0, .055, .055);
    B(g, M.metal, .006, .02, .22, .028, .03, .15); B(g, M.metal, .006, .02, .22, -.028, .03, .15); B(g, M.metal, .062, .04, .01, 0, .03, .26);
    B(g, M.furn, .05, .04, .06, 0, -.055, -.12);
    g.userData.tip = new THREE.Vector3(0, -.004, -.235); g.userData.hands = { r: [0, -.1, .035], l: [0, -.08, -.12] };
    return g;
  },
  mp5(M) {
    const g = new THREE.Group();
    Cz(g, M.body, .036, .3, 0, 0, -.02, 14); B(g, M.body, .05, .03, .26, 0, -.03, -.01);
    Cz(g, M.furn, .038, .14, 0, -.012, -.22, 12, .03);
    Cz(g, M.black, .012, .07, 0, 0, -.32, 10); Cz(g, M.black, .016, .025, 0, 0, -.36, 10);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.022, .005, 6, 14), M.black); ring.position.set(0, .05, -.29); g.add(ring);
    B(g, M.black, .006, .04, .01, 0, .03, -.29);
    B(g, M.black, .03, .03, .02, 0, .045, .1);
    curvedMag(g, M.black, 0, -.075, -.075, 4, .028, .045, .05, .2);
    B(g, M.furn, .045, .12, .055, 0, -.09, .08, -.22);
    B(g, M.furn, .04, .06, .14, 0, -.01, .18);
    B(g, M.metal, .006, .016, .2, .022, -.005, .2); B(g, M.metal, .006, .016, .2, -.022, -.005, .2); B(g, M.metal, .05, .05, .014, 0, -.01, .3);
    g.userData.tip = new THREE.Vector3(0, 0, -.37); g.userData.hands = { r: [0, -.08, .09], l: [0, -.05, -.22] };
    return g;
  },
  aksu(M) {
    const g = GUN.ak(M, { short: true });
    return g;
  },
  p90(M) {
    const g = new THREE.Group();
    B(g, M.body, .07, .09, .5, 0, -.01, .02); B(g, M.body, .07, .05, .14, 0, -.075, .2);
    B(g, M.furn, .075, .1, .14, 0, -.07, -.12, .25);
    const hole = new THREE.Mesh(new THREE.TorusGeometry(.03, .012, 6, 14), M.black); hole.rotation.y = Math.PI / 2; hole.position.set(0, -.08, -.05); g.add(hole);
    B(g, GM.clear, .05, .03, .36, 0, .05, .02);
    for (let i = 0; i < 10; i++) Cz(g, GM.brass, .006, .02, 0, .05, -.14 + i * .034, 6);
    B(g, M.black, .03, .04, .1, 0, .085, .03); Cz(g, GM.glass, .012, .005, 0, .09, -.02, 10);
    Cz(g, M.black, .013, .05, 0, -.005, -.26, 10);
    g.userData.tip = new THREE.Vector3(0, -.005, -.29); g.userData.hands = { r: [0, -.1, -.03], l: [0, -.08, -.16] };
    return g;
  },
  pump(M) {
    const g = new THREE.Group();
    B(g, M.metal, .06, .08, .24, 0, 0, .02);
    Cz(g, M.metal, .019, .52, 0, .02, -.36, 12); Cz(g, M.metal, .017, .42, 0, -.022, -.31, 12);
    B(g, M.black, .006, .012, .01, 0, .043, -.6);
    const pump = new THREE.Group(); pump.position.set(0, -.024, -.28); g.add(pump);
    Cz(pump, M.furn, .03, .17, 0, 0, 0, 12); for (let i = 0; i < 7; i++) Cz(pump, M.black, .031, .006, 0, 0, -.07 + i * .022, 12);
    B(g, M.furn, .044, .1, .055, 0, -.075, .14, -.35);
    B(g, M.furn, .05, .09, .26, 0, -.04, .27, .12); B(g, GM.rubber, .052, .11, .02, 0, -.06, .4, .12);
    B(g, M.black, .012, .03, .05, 0, -.05, .07);
    g.userData.tip = new THREE.Vector3(0, .02, -.62); g.userData.hands = { r: [0, -.08, .14], l: [0, -.05, -.28] }; g.userData.pump = pump;
    return g;
  },
  saiga(M) { return GUN.ak(M, { saiga: true }); },
  ak(M, o = {}) {
    const g = new THREE.Group(), sh = o.short, sa = o.saiga;
    B(g, M.metal, .056, .07, .36, 0, 0, .0);                                   // ствольная коробка
    Cz(g, M.metal, .028, .3, 0, .03, .0, 12).scale.set(1, 1, .7);              // крышка
    B(g, M.metal, .058, .004, .3, 0, .008, .0);
    B(g, M.black, .01, .03, .04, .032, .0, -.05);                               // рукоять затвора
    Cz(g, M.metal, .012, .005 + (sh ? .2 : .44), 0, .012, sh ? -.29 : -.4, 10);  // ствол
    Cz(g, M.metal, .013, sh ? .09 : .26, 0, .045, sh ? -.22 : -.3, 10);          // газовая трубка
    B(g, M.furn, .052, .045, sh ? .14 : .22, 0, -.008, sh ? -.25 : -.3);            // цевьё
    B(g, M.furn, .044, .03, sh ? .12 : .18, 0, .045, sh ? -.24 : -.29);
    if (sh) { Cz(g, M.metal, .02, .08, 0, .012, -.42, 12, .03); }
    else { B(g, M.metal, .008, .04, .01, 0, .045, -.55); Cz(g, M.metal, .017, .06, 0, .012, -.62, 10); for (let i = 0; i < 2; i++) B(g, M.black, .02, .006, .012, 0, .02, -.6 - i * .02); }
    B(g, M.black, .01, .018, .02, 0, .05, -.1);                                 // прицел
    if (sa) B(g, M.black, .04, .14, .09, 0, -.1, -.1);                          // коробчатый магазин
    else curvedMag(g, M.body === GM.metal ? finish.alloy : M.body, 0, -.075, -.08, 5, .036, .05, .075, .14);
    B(g, M.furn, .044, .12, .055, 0, -.085, .12, -.25);                         // пистолетная рукоять
    B(g, M.black, .012, .03, .06, 0, -.05, .06);
    if (sh) { B(g, M.metal, .006, .018, .26, .03, .0, .3); B(g, M.metal, .006, .018, .26, -.03, .0, .3); B(g, M.metal, .066, .07, .012, 0, -.02, .43); }
    else { const s = B(g, M.furn, .05, .085, .3, 0, -.035, .33, .12); s.scale.set(1, 1, 1); B(g, GM.rubber, .052, .1, .015, 0, -.055, .48, .12); }
    g.userData.tip = new THREE.Vector3(0, .012, sh ? -.47 : -.65); g.userData.hands = { r: [0, -.09, .12], l: [0, -.04, sh ? -.24 : -.3] };
    return g;
  },
  m4(M, o = {}) {
    const g = new THREE.Group(), long = o.long || 1;
    B(g, M.body, .055, .062, .3, 0, .01, .0);                                       // верхний ресивер
    B(g, M.body, .05, .05, .22, 0, -.035, .03);                                      // нижний
    rail(g, M.black, .3, 0, .045, .0);
    B(g, M.body, .06, .06, .26 * long, 0, .012, -.28 * long);                         // цевьё с рельсами
    for (let i = 0; i < 6; i++) B(g, M.black, .062, .012, .02, 0, .012, -.18 * long - i * .035 * long);
    rail(g, M.black, .25 * long, 0, .048, -.28 * long);
    Cz(g, M.metal, .011, .14, 0, .012, -.46 * long, 10); Cz(g, M.black, .016, .05, 0, .012, -.55 * long - .02, 8);
    B(g, M.black, .006, .04, .012, 0, .07, -.38 * long);                               // мушка
    // коллиматор
    B(g, M.black, .035, .012, .06, 0, .058, .0); B(g, M.black, .006, .045, .055, .016, .085, .0); B(g, M.black, .006, .045, .055, -.016, .085, .0); B(g, M.black, .038, .008, .055, 0, .108, .0);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(.0035, 6, 6), GM.red); dot.position.set(0, .085, -.02); g.add(dot);
    B(g, M.black, .034, .13, .07, 0, -.11, -.08, .1);                                 // магазин
    B(g, M.furn, .042, .11, .052, 0, -.09, .1, -.3);
    B(g, M.black, .01, .03, .055, 0, -.068, .04);
    Cz(g, M.black, .018, .2, 0, .0, .24, 10);                                         // буферная трубка
    B(g, M.furn, .045, .09, .14, 0, -.02, .3); B(g, GM.rubber, .047, .1, .015, 0, -.02, .38);
    g.userData.tip = new THREE.Vector3(0, .012, -.57 * long - .02); g.userData.hands = { r: [0, -.085, .1], l: [0, -.03, -.3 * long] };
    return g;
  },
  scar(M) {
    const g = GUN.m4(M, { long: 1.08 });
    B(g, M.body, .064, .05, .2, 0, .02, -.24);   // угловатое цевьё
    return g;
  },
  g36(M) {
    const g = new THREE.Group();
    B(g, M.body, .058, .085, .38, 0, -.005, -.02);
    B(g, M.body, .05, .06, .2, 0, -.005, -.3);
    for (let i = 0; i < 5; i++) B(g, M.black, .06, .025, .012, 0, -.02, -.24 - i * .025);
    Cz(g, M.metal, .011, .14, 0, .0, -.45, 10); Cz(g, M.black, .016, .04, 0, .0, -.53, 8);
    B(g, M.body, .03, .04, .26, 0, .07, -.05); B(g, M.body, .03, .03, .03, 0, .05, -.16); B(g, M.body, .03, .03, .03, 0, .05, .07);   // ручка с прицелом
    Cz(g, M.black, .016, .08, 0, .1, -.05, 12); Cz(g, GM.glass, .015, .004, 0, .1, -.092, 12);
    B(g, GM.clear, .034, .13, .07, 0, -.11, -.09, .14);
    B(g, M.furn, .042, .11, .052, 0, -.1, .1, -.3);
    B(g, M.body, .02, .07, .22, 0, -.0, .28); B(g, M.body, .045, .1, .02, 0, -.02, .39); B(g, M.body, .045, .015, .22, 0, -.06, .28);
    g.userData.tip = new THREE.Vector3(0, .0, -.55); g.userData.hands = { r: [0, -.09, .1], l: [0, -.05, -.3] };
    return g;
  },
  svd(M) {
    const g = new THREE.Group();
    B(g, M.metal, .052, .065, .3, 0, 0, .02);
    Cz(g, M.metal, .011, .5, 0, .012, -.47, 10); Cz(g, M.black, .016, .07, 0, .012, -.74, 8);
    B(g, M.furn, .05, .05, .22, 0, .005, -.24); B(g, M.black, .008, .035, .01, 0, .045, -.68);
    B(g, M.black, .034, .1, .07, 0, -.08, -.05);
    scope(g, M, .2, .02, 0, .08, -.02);
    B(g, M.furn, .045, .02, .3, 0, .02, .3, .02); B(g, M.furn, .045, .02, .28, 0, -.09, .3, -.18);   // рамный приклад
    B(g, M.furn, .045, .14, .03, 0, -.06, .44); B(g, M.furn, .045, .11, .03, 0, -.04, .17, -.4);
    B(g, M.furn, .04, .03, .12, 0, .04, .28);
    g.userData.tip = new THREE.Vector3(0, .012, -.78); g.userData.hands = { r: [0, -.07, .16], l: [0, -.025, -.24] };
    return g;
  },
  sv98(M) {
    const g = new THREE.Group();
    B(g, M.metal, .05, .06, .26, 0, .0, .0);
    Cz(g, M.metal, .016, .5, 0, .01, -.38, 12, .012); Cz(g, M.black, .025, .16, 0, .01, -.68, 12);   // ствол + глушитель
    B(g, M.furn, .06, .07, .44, 0, -.03, -.12);                                                   // ложе
    Cx(g, M.metal, .006, .05, .03, .02, .08); const knob = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 8), M.black); knob.position.set(.055, .02, .08); g.add(knob);
    scope(g, M, .26, .024, 0, .08, -.02);
    B(g, M.black, .03, .06, .06, 0, -.08, -.03);
    B(g, M.furn, .044, .1, .05, 0, -.09, .16, -.35);
    B(g, M.furn, .055, .09, .26, 0, -.035, .33); B(g, M.furn, .05, .03, .14, 0, .03, .3); B(g, GM.rubber, .057, .11, .02, 0, -.04, .47);
    B(g, M.black, .01, .012, .14, .02, -.065, -.32); B(g, M.black, .01, .012, .14, -.02, -.065, -.32);   // сложенные сошки
    g.userData.tip = new THREE.Vector3(0, .01, -.77); g.userData.hands = { r: [0, -.08, .15], l: [0, -.04, -.2] };
    return g;
  },
  pkm(M) {
    const g = new THREE.Group();
    B(g, M.metal, .066, .085, .38, 0, 0, .0); B(g, M.metal, .07, .02, .2, 0, .05, -.02);
    Cz(g, M.metal, .016, .52, 0, .012, -.44, 12); Cz(g, M.black, .022, .08, 0, .012, -.72, 8);
    for (let i = 0; i < 5; i++) Cz(g, M.black, .019, .008, 0, .012, -.3 - i * .05, 12);
    Cz(g, M.metal, .012, .3, 0, -.02, -.34, 10);
    B(g, M.black, .01, .05, .01, 0, .05, -.64);
    B(g, M.metal, .016, .05, .1, 0, .09, -.12); B(g, M.furn, .02, .02, .12, 0, .12, -.12);            // ручка
    B(g, std(0x3d4a2c, .8, .2), .11, .13, .1, -.02, -.12, -.06);                                         // короб с лентой
    for (let i = 0; i < 6; i++) B(g, GM.brass, .012, .012, .03, .04 + i * .012, -.03 - i * .01, -.06);
    B(g, M.furn, .044, .12, .055, 0, -.09, .12, -.25);
    B(g, M.furn, .025, .1, .3, 0, -.03, .32); B(g, M.furn, .045, .14, .03, 0, -.05, .47);
    B(g, M.metal, .01, .14, .012, .03, -.08, -.6, .3); B(g, M.metal, .01, .14, .012, -.03, -.08, -.6, -.3);   // сошки
    g.userData.tip = new THREE.Vector3(0, .012, -.76); g.userData.hands = { r: [0, -.09, .12], l: [0, .0, -.32] };
    return g;
  },
};
const DEFAULT_FURN = { ak: 'wood', saiga: 'polymer', aksu: 'wood', svd: 'wood', pump: 'wood', sv98: 'olive', pkm: 'wood', g36: 'polymer', glock: 'metal', fiveseven: 'polymer', deagle: 'polymer', beretta: 'black' };
const DEFAULT_BODY = { glock: 'metal', fiveseven: 'tan', deagle: 'metal', beretta: 'metal', g36: 'polymer', p90: 'polymer', scar: 'tan', m4: 'black' };
export function buildGun(model, skin, sticker) {
  const sm = skinMat(skin), f = GUN[model] || GUN.glock;
  const M = { body: sm || GM[DEFAULT_BODY[model] || 'metal'], furn: sm || GM[DEFAULT_FURN[model] || 'polymer'], metal: GM.metal, black: GM.black };
  const g = f(M); embellish(g,model); batchParts(g); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  if (sticker) addSticker(g, sticker);
  return g;
}

// ---------- Наклейки ----------
const stickCache = new Map();
export function stickerTex(id) {
  if (stickCache.has(id)) return stickCache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.translate(64, 64); g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = '#fff';
  const star = (r1, r2, n = 5) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? r2 : r1, a = -Math.PI / 2 + i * Math.PI / n; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); };
  const fillStroke = col => { g.stroke(); g.fillStyle = col; g.fill(); };
  if (id === 'star') { star(54, 22); fillStroke('#ffcc22'); }
  else if (id === 'bolt') { g.beginPath(); [[10, -56], [-30, 8], [-2, 8], [-14, 56], [30, -10], [2, -10]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); fillStroke('#ffe14a'); }
  else if (id === 'heart') { g.beginPath(); g.moveTo(0, 44); g.bezierCurveTo(-60, 0, -40, -50, 0, -20); g.bezierCurveTo(40, -50, 60, 0, 0, 44); fillStroke('#e8304a'); }
  else if (id === 'target') { for (const [r, col] of [[54, '#e8304a'], [40, '#fff'], [26, '#e8304a'], [12, '#fff']]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = col; g.fill(); } }
  else if (id === 'smile') { g.beginPath(); g.arc(0, 0, 52, 0, 7); fillStroke('#ffd23a'); g.fillStyle = '#222'; g.beginPath(); g.arc(-18, -12, 7, 0, 7); g.arc(18, -12, 7, 0, 7); g.fill(); g.lineWidth = 7; g.strokeStyle = '#222'; g.beginPath(); g.arc(0, 4, 28, .3, Math.PI - .3); g.stroke(); }
  else if (id === 'paw') { g.fillStyle = '#f2efe6'; g.strokeStyle = '#333'; g.lineWidth = 5; for (const [x, y, r] of [[0, 18, 26], [-34, -14, 12], [-12, -36, 12], [12, -36, 12], [34, -14, 12]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); } }
  else if (id === 'gg') { g.font = 'bold 76px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeText('GG', 0, 4); g.fillStyle = '#29c46a'; g.fillText('GG', 0, 4); }
  else if (id === 'crown') { g.beginPath(); [[-50, 34], [-50, -26], [-25, 4], [0, -40], [25, 4], [50, -26], [50, 34]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); fillStroke('#ffc21a'); }
  else if (id === 'flame') { g.beginPath(); g.moveTo(0, 56); g.bezierCurveTo(-50, 40, -40, -10, -10, -56); g.bezierCurveTo(-6, -20, 20, -30, 18, -50); g.bezierCurveTo(50, -10, 46, 40, 0, 56); fillStroke('#ff7a1a'); g.beginPath(); g.moveTo(0, 50); g.bezierCurveTo(-22, 40, -18, 10, -2, -10); g.bezierCurveTo(4, 10, 24, 20, 0, 50); g.fillStyle = '#ffe14a'; g.fill(); }
  else { g.fillStyle = '#d24a2a'; g.beginPath(); g.roundRect ? g.roundRect(-58, -38, 116, 76, 14) : g.rect(-58, -38, 116, 76); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.font = 'bold 30px Arial'; g.textAlign = 'center'; g.fillText('РУБЕЖ', 0, -6); g.font = 'bold 26px Arial'; g.fillText('5×5', 0, 24); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; stickCache.set(id, t); return t;
}
// Наклейка на обе стороны ствольной коробки: ищем поверхность лучом
export function addSticker(gun, id) {
  if (!id) return;
  gun.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(gun), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const size = Math.min(.075, Math.max(.04, sz.y * .38));
  const meshes = []; gun.traverse(o => { if (o.isMesh) meshes.push(o); });
  const mat = new THREE.MeshStandardMaterial({ map: stickerTex(id), transparent: true, roughness: .5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 });
  const rc = new THREE.Raycaster();
  // ищем на верхней части оружия у середины длины место, где наклейка помещается целиком
  const fits = (side, y, z) => [[0, 0], [size * .4, size * .4], [-size * .4, -size * .4], [size * .4, -size * .4], [-size * .4, size * .4]].every(([dy, dz]) => {
    rc.set(new THREE.Vector3(c.x + side * (sz.x + .2), y + dy, z + dz), new THREE.Vector3(-side, 0, 0)); return rc.intersectObjects(meshes, false).length > 0; });
  let spot = null;
  for (let k = 0; k < 14 && !spot; k++) for (const dz of [0, -.04, .04, -.08, .08, -.12]) {
    const y = box.max.y - size * .55 - k * .012, z = c.z + dz;
    if (fits(1, y, z) && fits(-1, y, z)) { spot = [y, z]; break; }
  }
  if (!spot) return;
  for (const side of [1, -1]) {
    rc.set(new THREE.Vector3(c.x + side * (sz.x + .2), spot[0], spot[1]), new THREE.Vector3(-side, 0, 0));
    const hit = rc.intersectObjects(meshes, false)[0]; if (!hit) continue;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    m.position.copy(hit.point).add(new THREE.Vector3(side * .0015, 0, 0)); m.rotation.y = side * Math.PI / 2;
    gun.worldToLocal(m.position); gun.add(m);
  }
}

// ---------- Ножи ----------
function bladeMesh(pts, holes, mat, thick = .006) {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) { const p = pts[i]; if (p.length === 4) s.quadraticCurveTo(p[0], p[1], p[2], p[3]); else s.lineTo(p[0], p[1]); }
  if (holes) for (const [x, y, r] of holes) { const h = new THREE.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(h); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 3, curveSegments: 16 });
  geo.translate(0, 0, -thick / 2);
  const m = new THREE.Mesh(geo, mat); m.rotation.y = Math.PI / 2; return m;   // ось x формы → -z мира
}
const KNIFE = {
  tactical(M) { return { blade: [[0, .012], [.2, .016], [.25, .0], [.21, -.018], [0, -.016]], handle: [.11, .028, M.grip], guard: true }; },
  bayonet(M) { return { blade: [[0, .014], [.16, .016], [.2, .028], [.28, .0], [.22, -.02], [0, -.018]], handle: [.12, .03, M.grip], guard: true, fuller: true }; },
  cleaver(M) { return { blade: [[0, .03], [.2, .035], [.23, .0], [.23, -.04], [0, -.03]], handle: [.11, .03, M.wood] }; },
  machete(M) { return { blade: [[0, .014], [.32, .022], [.4, .03, .42, .0], [.38, -.025], [0, -.018]], handle: [.12, .03, M.grip] }; },
  kukri(M) { return { blade: [[0, .012], [.12, .02, .22, .0], [.3, -.03], [.3, -.07, .2, -.05], [.1, -.035, 0, -.02]], handle: [.11, .03, M.wood], guard: true }; },
  dagger(M) { return { blade: [[0, .018], [.24, .006], [.27, .0], [.24, -.006], [0, -.018]], handle: [.11, .026, M.grip], guard: true, fuller: true }; },
  butterfly(M) { return { blade: [[0, .012], [.17, .014], [.22, .0], [.18, -.016], [0, -.014]], handle: [.13, .026, M.metal], split: true }; },
  karambit(M) { return { blade: [[0, .015], [.08, .03, .16, .0], [.2, -.05], [.12, -.03, .04, -.012], [0, -.012]], handle: [.1, .028, M.grip], ring: true, curved: true }; },
};
export function buildKnife(id, skin) {
  const sm = skinMat(skin), g = new THREE.Group(), M = { grip: GM.polymer, wood: GM.wood2, metal: GM.steel };
  const k = (KNIFE[id] || KNIFE.tactical)(M), bladeM = sm || GM.steel;
  const [hl, hw, hm] = k.handle;
  // рукоять (вдоль z, сзади), клинок от z = 0 вперёд
  if (k.split) { B(g, hm, .012, hw, hl, .008, 0, hl / 2); B(g, hm, .012, hw, hl, -.008, 0, hl / 2); for (let i = 0; i < 4; i++) Cx(g, GM.black, .006, .03, 0, 0, .02 + i * .03, 6); }
  else { const h = B(g, hm, .026, hw, hl, 0, 0, hl / 2); for (let i = 0; i < 5; i++) B(g, GM.black, .028, hw + .002, .006, 0, 0, .015 + i * .022); if (k.curved) h.rotation.x = .35; }
  if (k.guard) B(g, GM.metal, .03, hw * 1.9, .01, 0, 0, -.003);
  if (k.ring) { const r = new THREE.Mesh(new THREE.TorusGeometry(.02, .006, 6, 14), GM.metal); r.rotation.y = Math.PI / 2; r.position.set(0, .03, hl + .01); g.add(r); }
  if(!k.curved) {
    for(const side of [-1,1])for(const z of [.014,hl-.014])Cx(g,finish.copper,.004,.004,side*.014,0,z,8);
    B(g,finish.copper,.03,hw+.004,.005,0,0,.006);
  }
  const b = bladeMesh(k.blade, null, bladeM); b.position.z = -.002; g.add(b);
  if (k.fuller) { const f = B(g, GM.black, .008, .004, .12, 0, .002, -.07); f.material = GM.metal; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.tip = new THREE.Vector3(0, 0, -.2); g.userData.hands = { r: [0, 0, hl * .5], l: null, knife: true };
  return g;
}

// ---------- Гранаты ----------
export function buildNade(type) {
  const g = new THREE.Group();
  if (type === 'molly') {   // бутылка с тряпкой
    const glass = new THREE.MeshStandardMaterial({ color: 0x5f7a3a, roughness: .15, metalness: .1, transparent: true, opacity: .75 });
    Cy(g, glass, .03, .1, 0, 0, 0, 14); Cy(g, glass, .012, .05, 0, .07, 0, 10);
    Cy(g, std(0xc77a2a, .5, 0), .028, .05, 0, -.02, 0, 12);    // жидкость
    const rag = B(g, std(0xd9d0bb, .9, 0), .03, .05, .02, 0, .11, 0); rag.rotation.z = .3;
    const fl = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa020 })); fl.position.set(.005, .14, 0); fl.scale.set(1, 1.6, 1); g.add(fl);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.userData.tip = new THREE.Vector3(0, 0, -.05); g.userData.hands = { r: [0, -.02, .01], l: [-.06, -.05, .05], nade: true };
    return g;
  }
  if (type === 'decoy') {
    Cy(g, std(0x6b5a3a, .7, .2), .03, .1, 0, 0, 0, 12); Cy(g, std(0x2b6a3a, .6, .1), .031, .015, 0, .03, 0, 12); Cy(g, std(0x2b6a3a, .6, .1), .031, .015, 0, -.03, 0, 12);
  } else if (type === 'he') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(.04, 14, 10), std(0x48552f, .7, .1)); b.scale.set(1, 1.2, 1); g.add(b);
    for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(.04, .003, 4, 16), std(0x36401f, .8, .1)); r.rotation.x = Math.PI / 2; r.position.y = -.03 + i * .02; r.scale.setScalar(Math.cos((-.03 + i * .02) / .048)); g.add(r); }
  } else {
    Cy(g, type === 'flash' ? std(0x6c7378, .5, .5) : std(0x3c4744, .7, .2), .032, .11, 0, 0, 0, 14);
    Cy(g, type === 'flash' ? std(0xe0c030, .6, .1) : std(0xd8dde0, .6, .1), .0325, .02, 0, .02, 0, 14);
    if (type === 'flash') for (let i = 0; i < 6; i++) { const h = Cy(g, GM.black, .006, .004, Math.cos(i) * .03, -.02, Math.sin(i) * .03, 6); h.rotation.z = Math.PI / 2; }
  }
  Cy(g, GM.metal, .014, .03, 0, .065, 0, 10);
  B(g, GM.steel, .012, .09, .008, .02, .03, 0, 0, 0, -.12);   // скоба
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.012, .002, 5, 12), GM.steel); ring.position.set(-.02, .075, 0); ring.rotation.y = Math.PI / 2; g.add(ring);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData.tip = new THREE.Vector3(0, 0, -.05); g.userData.hands = { r: [0, -.02, .01], l: [-.06, -.05, .05], nade: true };
  return g;
}

// ---------- Бомба (С4-подобный заряд, своя модель) ----------
export function buildBomb() {
  const g = new THREE.Group();
  B(g, std(0x6d6a52, .8, .05), .32, .1, .2, 0, .05, 0);
  for (let i = 0; i < 4; i++) B(g, std(0xb9a77a, .9, 0), .07, .08, .18, -.12 + i * .08, .1, 0);   // бруски взрывчатки
  B(g, std(0x1b1d1f, .5, .3), .14, .03, .1, .04, .155, 0);                                          // пульт
  const scr = B(g, new THREE.MeshBasicMaterial({ color: 0x9cff7a }), .08, .005, .035, .04, .172, -.02);
  for (let i = 0; i < 6; i++) B(g, std(0x3a3d40, .5, .3), .014, .004, .014, .01 + (i % 3) * .025, .172, .025 + (i > 2 ? .02 : 0));
  const wire = new THREE.Mesh(new THREE.TorusGeometry(.06, .005, 5, 16, Math.PI), std(0xc02020, .6, 0)); wire.position.set(-.08, .14, 0); g.add(wire);
  const led = new THREE.Mesh(new THREE.SphereGeometry(.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a1a })); led.position.set(.1, .17, .03); g.add(led);
  g.userData.led = led; g.userData.screen = scr;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------- Руки от первого лица ----------
function limb(parent, a, b, w, m, h = w) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), d = Bv.clone().sub(A), L = d.length();
  const o = new THREE.Mesh(uniformGeometry(w,h,L,true), m); o.position.copy(A).addScaledVector(d, .5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); parent.add(o); return o;
}
export const TEAM_LOOK = [
  { sleeve: std(0x6b5d3f, .9, 0), glove: std(0x31323d, .65, 0), cuff: std(0x4f4430, .9, 0) },   // террористы: куртка хаки
  { sleeve: std(0x3a4656, .9, 0), glove: std(0x192637, .69, 0), cuff: std(0x4a5140, .9, 0) },   // спецназ: тёмная форма
];
export function addArms(g, team) {
  const h = g.userData.hands || {}, L = TEAM_LOOK[team] || TEAM_LOOK[1];
  const hand = (p, side) => {
    const [x, y, z] = p, sx = side;
    const pad=(mat,u,v,t,w,height,depth,angle=0)=>{
      const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),mat);
      mesh.scale.set(w,height,depth);mesh.position.set(u,v,t);mesh.rotation.x=angle;g.add(mesh);
    };
    pad(L.glove,x+.012*sx,y,z+.014,.041,.05,.063,-.23);
    for(let f=0;f<4;f++){
      const fy=y+.035-f*.019;
      pad(finish.fabric,x,fy,z-.032,.037,.012,.021);
      pad(GM.rubber,x+sx*.032,fy,z-.017,.015,.011,.021);
      pad(finish.fabric,x+sx*.038,fy,z+.012,.014,.012,.027,.12);
    }
    pad(L.glove,x+sx*.034,y+.033,z+.008,.021,.021,.055,.39);
    pad(GM.rubber,x+sx*.012,y-.006,z+.049,.039,.034,.032,-.48);
    for(let i=-1;i<=1;i++){
      pad(finish.fabric,x+sx*.012+i*.015,y-.003,z+.075-i*i*.004,.008,.019,.008,-.14);
    }
    pad(L.cuff,x+sx*.024,y-.04,z+.071,.042,.039,.052,.4);
    const band=Cy(g,GM.rubber,.047,.03,x+sx*.032,y-.055,z+.091,24);
    band.rotation.x=1.05;band.rotation.z=sx*.17;
    B(g,finish.fabric,.052,.012,.028,x+sx*.029,y-.014,z+.106,.46);
    B(g,finish.copper,.036,.004,.005,x+sx*.029,y-.007,z+.109,.46);
    const wrist = [x + .03 * sx, y - .05, z + .06], elbow = [x + .14 * sx, y - .22, z + .42];
    limb(g, [x + .01 * sx, y - .02, z + .03], wrist, .05, L.cuff);
    limb(g, wrist, elbow, .075, L.sleeve, .085);
    limb(g, elbow, [x + .26 * sx, y - .4, z + .9], .09, L.sleeve, .1);
  };
  if (h.r) hand(h.r, 1);
  if (h.l) hand(h.l, -1);
  batchParts(g);
  return g;
}

// ---------- Бойцы (вид со стороны) ----------
const charMat = new Map();
const cm = (c, r = .85) => { if (!charMat.has(c + ':' + r)) charMat.set(c + ':' + r, new THREE.MeshLambertMaterial({ color: c })); return charMat.get(c + ':' + r); };
let shemaghTex = null, spetsTex = null;
function shemagh() {
  if (!shemaghTex) shemaghTex = canvasTex((g, w, h) => { g.fillStyle = '#e8e2d4'; g.fillRect(0, 0, w, h); g.fillStyle = '#9b1e1e'; for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) if ((x + y) / 16 % 2 === 0) g.fillRect(x + 3, y + 3, 10, 10); g.strokeStyle = 'rgba(80,20,20,.5)'; for (let i = 0; i < w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } }, 128, 128);
  return new THREE.MeshLambertMaterial({ map: shemaghTex });
}
function spetsPatch() {
  if (!spetsTex) spetsTex = canvasTex((g, w, h) => { g.fillStyle = '#1b1f26'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8e8e8'; g.font = 'bold 44px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('СПЕЦНАЗ', w / 2, h / 2 + 2); }, 256, 64);
  return new THREE.MeshLambertMaterial({ map: spetsTex });
}
// Скругляем только крупные детали. Геометрия общая для одинаковых размеров.
const uniformParts = new Map();
function uniformGeometry(w,h,d,item=false) {
  const key = [w,h,d,item].join('/');
  if (uniformParts.has(key)) return uniformParts.get(key);
  const radius = item && Math.min(w,h,d)>.009 ? Math.min(.008,Math.min(w,h,d)*.23) : Math.min(w,h,d) >= .1 ? Math.min(.05,w*.23,h*.23,d*.23) : 0;
  const segments = radius ? 3 : 1;
  const geo = new THREE.BoxGeometry(w,h,d,segments,segments,segments);
  if (radius) {
    const pos = geo.attributes.position, normal = geo.attributes.normal;
    const half = new THREE.Vector3(w/2,h/2,d/2);
    const limit = half.clone().addScalar(-radius);
    const lower = limit.clone().negate();
    for (let i=0; i<pos.count; i++) {
      const point = new THREE.Vector3().fromBufferAttribute(pos,i);
      for (const k of ['x','y','z']) {
        if (Math.abs(point[k]) < half[k]*.9) point[k]=Math.sign(point[k])*limit[k];
      }
      const center = point.clone().clamp(lower,limit);
      const n = point.sub(center).normalize();
      center.addScaledVector(n,radius);
      pos.setXYZ(i,center.x,center.y,center.z);
      normal.setXYZ(i,n.x,n.y,n.z);
    }
  }
  uniformParts.set(key,geo);
  return geo;
}
function cbox(w, h, d, m, x, y, z, parent, rx = 0, ry = 0, rz = 0) { const b = new THREE.Mesh(uniformGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.set(rx, ry, rz); b.castShadow = true; parent.add(b); return b; }
function ccyl(r, h, m, x, y, z, parent, seg = 10, r2 = r) { const b = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), m); b.position.set(x, y, z); b.castShadow = true; parent.add(b); return b; }
// variant — число, по которому выбирается внешность (у каждого бойца своя)
// Облики бойцов, которые можно выбрать в «Арсенале» (look 0…5). Для спецназа — расцветка формы, для террористов — одежда.
export const LOOKS = [
  [{ name: 'Боевик', price: 0 }, { name: 'Наёмник', price: 0 }, { name: 'Партизан', price: 0 }, { name: 'Подрывник', price: 400 }, { name: 'Пустынный рейдер', price: 500 }, { name: 'Главарь', price: 800 }],
  [{ name: 'Штурмовик', price: 0 }, { name: 'Городской камуфляж', price: 0 }, { name: 'Лесной камуфляж', price: 0 }, { name: 'Пустынный камуфляж', price: 400 }, { name: 'Зимний', price: 500 }, { name: 'Ночной (чёрный)', price: 800 }],
];
const SP_PAL = [   // брюки, куртка, жилет, подсумки, шлем
  [0x34404f, 0x3c4858, 0x4a5140, 0x5a6249, 0x3a4048], [0x5a5e66, 0x6a6e76, 0x4a4e56, 0x5c6068, 0x4a4e56], [0x4a5a38, 0x56663e, 0x3e4a2e, 0x55603e, 0x4a5636],
  [0x9a8460, 0xa8936c, 0x8a7a58, 0x96845e, 0x8f7e5a], [0xc8ccd2, 0xd8dce2, 0xa0a6ae, 0xb4bac2, 0xe8eaee], [0x1c1e22, 0x22252a, 0x18191c, 0x2a2c30, 0x1e2024],
];
const T_OUT = [[0, 0], [1, 2], [2, 1], [3, 3], [1, 1], [2, 3]];   // для облика террориста: [брюки, куртка]
export function makeChar(team, variant = 0, look = -1) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const T = team === 1, v0 = Math.abs(variant | 0), v = look >= 0 ? (T ? v0 : look) : v0, sp = SP_PAL[T && look >= 0 ? look % 6 : 0];
  const skin = cm([0xd9a77e, 0xc48a5f, 0x9b6a46, 0xe2b894][v0 % 4]);
  // Цвета
  const to = look >= 0 && !T ? T_OUT[look % 6] : null;
  const pantsC = T ? sp[0] : [0x3a4a66, 0x5a5a3c, 0x2a2a2a, 0x6e6450][to ? to[0] : v % 4];
  const topC = T ? sp[1] : look === 5 && !T ? 0x2a2a2a : [0x5b5b3a, 0x8a7650, 0x4a3426, 0x55565c][to ? to[1] : (v >> 1) % 4];
  const vestC = T ? sp[2] : look === 4 && !T ? 0x8a7650 : 0x3b2f22, bootC = T ? 0x161616 : [0x3a2a1c, 0xcfc8b8, 0x222222][v % 3];
  const pants = cm(pantsC), top = cm(topC), vest = cm(vestC), boot = cm(bootC), dark = cm(0x1a1a1a), pad = cm(T ? 0x23262a : 0x2a2a2a), pouch = cm(T ? sp[3] : 0x4a3b28);
  // Ноги
  const legs = [-.12, .12].map((x, i) => {
    const g = new THREE.Group(); g.position.set(x, .82, 0);
    cbox(.18, .44, .22, pants, 0, -.22, 0, g); cbox(.165, .4, .2, pants, 0, -.6, 0, g);
    cbox(.19, .12, .06, pad, 0, -.45, -.11, g);                                   // наколенник
    cbox(.19, .14, .3, boot, 0, -.76, -.04, g); cbox(.2, .03, .31, dark, 0, -.825, -.04, g);
    if (T && i === 1) { cbox(.07, .16, .12, dark, .11, -.25, 0, g); cbox(.04, .06, .06, dark, .12, -.16, -.03, g); }   // кобура на бедре
    if (!T && i === 0) cbox(.06, .12, .14, pouch, -.1, -.28, .02, g);                                                    // карман
    body.add(g); return g;
  });
  for(const leg of legs){
    for(const y of [-.31,-.48])cbox(.187,.04,.225,pad,0,y,0,leg);
    cbox(.14,.12,.05,pouch,0,-.21,.11,leg);
    cbox(.145,.034,.058,vest,0,-.166,.11,leg);
  }
  const torso = new THREE.Group(); torso.position.y = .82; body.add(torso);
  cbox(.46, .2, .28, pants, 0, .05, 0, torso);                                     // таз
  cbox(.48, .05, .3, dark, 0, .14, 0, torso);                                      // ремень
  cbox(.07, .07, .04, cm(0x8a8a8a), 0, .14, -.155, torso);                         // пряжка
  cbox(.46, .5, .27, top, 0, .4, 0, torso);                                        // корпус
  if (T) {
    // Бронежилет-плитник с подсумками
    cbox(.42, .42, .07, vest, 0, .42, -.16, torso); cbox(.42, .42, .07, vest, 0, .42, .16, torso);
    cbox(.07, .3, .3, vest, .23, .37, 0, torso); cbox(.07, .3, .3, vest, -.23, .37, 0, torso);
    cbox(.08, .06, .3, vest, .15, .66, 0, torso); cbox(.08, .06, .3, vest, -.15, .66, 0, torso);
    for (let i = 0; i < 3; i++) { cbox(.1, .14, .05, pouch, -.13 + i * .13, .3, -.215, torso); cbox(.1, .03, .055, dark, -.13 + i * .13, .37, -.215, torso); }
    cbox(.12, .08, .05, pouch, .12, .53, -.21, torso); cbox(.09, .1, .05, pouch, -.12, .53, -.21, torso);
    cbox(.36, .09, .01, spetsPatch(), 0, .5, .2, torso);                           // надпись на спине
    cbox(.14, .2, .08, pouch, .12, .36, .23, torso); ccyl(.006, .4, dark, .16, .62, .24, torso, 5);   // рация с антенной
  } else {
    // Разгрузка с подсумками под магазины
    cbox(.4, .2, .06, vest, 0, .32, -.16, torso);
    for (let i = 0; i < 3; i++) { cbox(.1, .17, .06, pouch, -.12 + i * .12, .32, -.2, torso); cbox(.1, .03, .065, vest, -.12 + i * .12, .41, -.2, torso); }
    cbox(.06, .06, .3, vest, .14, .58, -.02, torso, .35); cbox(.06, .06, .3, vest, -.14, .58, -.02, torso, .35);
    cbox(.46, .08, .28, top, 0, .63, 0, torso);
    for (const side of [-1,1]) {
      cbox(.054,.48,.027,vest,side*.135,.413,.145,torso,0,0,-side*.14);
      cbox(.068,.038,.031,dark,side*.135,.405,.16,torso);
    }
    cbox(.38,.048,.025,vest,0,.505,.158,torso);
    if (v % 3 === 0) cbox(.3, .32, .14, cm(0x3c3a2e), 0, .42, .2, torso);        // рюкзак
  }
  // Голова
  const head = new THREE.Group(); head.position.y = .82; torso.add(head);
  ccyl(.075, .12, T ? dark : skin, 0, -.1, 0, head, 8);
  if (T) {
    cbox(.25, .27, .26, cm(0x26292e), 0, 0, 0, head);                              // балаклава
    cbox(.2, .05, .02, skin, 0, .035, -.132, head);                                // кожа вокруг глаз
    if (v % 2 === 0) {
      cbox(.22, .06, .04, cm(0x0c0c0c), 0, .035, -.145, head);                     // очки
      const lens = cbox(.08, .04, .01, cm(0x2a4a6a), .05, .035, -.166, head); cbox(.08, .04, .01, lens.material, -.05, .035, -.166, head);
    } else {
      // противогаз / респиратор
      cbox(.16, .1, .05, cm(0x2b2b2b), 0, -.06, -.14, head); ccyl(.04, .05, cm(0x3a3a3a), .07, -.07, -.18, head, 10).rotation.x = Math.PI / 2; ccyl(.04, .05, cm(0x3a3a3a), -.07, -.07, -.18, head, 10).rotation.x = Math.PI / 2;
    }
    // Шлем
    const helmM = cm(look >= 0 ? sp[4] : v % 3 === 2 ? 0x5a5e44 : 0x3a4048);
    const hel = new THREE.Mesh(new THREE.SphereGeometry(.17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.1), helmM); hel.scale.set(1, .85, 1.08); hel.position.y = .07; hel.castShadow = true; head.add(hel);
    cbox(.04, .03, .16, dark, .16, .06, 0, head); cbox(.04, .03, .16, dark, -.16, .06, 0, head);   // рельсы
    cbox(.08, .05, .03, dark, 0, .12, -.17, head);                                                // крепление ПНВ
    ccyl(.045, .06, cm(0x303030), .13, -.01, 0, head, 10).rotation.z = Math.PI / 2; ccyl(.045, .06, cm(0x303030), -.13, -.01, 0, head, 10).rotation.z = Math.PI / 2;   // наушники
  } else {
    cbox(.24, .26, .25, skin, 0, 0, 0, head);
    const look = v % 3;
    if (look === 0) {   // балаклава с прорезью
      cbox(.255, .27, .26, dark, 0, .005, 0, head); cbox(.2, .05, .02, skin, 0, .03, -.132, head);
      cbox(.04, .015, .01, cm(0xffffff), .05, .03, -.143, head); cbox(.04, .015, .01, cm(0xffffff), -.05, .03, -.143, head);
    } else if (look === 1) {   // арафатка
      const sh = shemagh();
      cbox(.27, .2, .27, sh, 0, .06, 0, head); cbox(.26, .12, .27, sh, 0, -.08, -.005, head); cbox(.24, .04, .02, skin, 0, .02, -.135, head);
      cbox(.2, .16, .06, sh, 0, -.12, .12, head, .3);
      cbox(.09, .035, .01, cm(0x111111), .05, .022, -.142, head); cbox(.09, .035, .01, cm(0x111111), -.05, .022, -.142, head);
    } else {   // шапка + бандана
      cbox(.255, .1, .26, cm(0x2a2a2a), 0, .12, 0, head); cbox(.26, .03, .27, cm(0x3a3a3a), 0, .07, 0, head);
      cbox(.25, .12, .26, cm([0x7a1a1a, 0x1a2a4a, 0x2a4a2a][v % 3]), 0, -.08, -.005, head);
      cbox(.2, .04, .02, cm(0x111111), 0, .025, -.135, head);
    }
  }
  for(const side of [-1,1]){
    cbox(.083,.104,.26,vest,side*.22,.56,0,torso);
    cbox(.086,.03,.19,cm(T?0x589cdb:0xe5903c),side*.223,.56,0,torso);
  }
  cbox(.28,.077,.054,pad,0,.23,.145,torso);
  cbox(.12,.054,.015,cm(0x90877a),0,.23,.174,torso);
  // Руки (группа поворачивается вверх-вниз вместе с прицелом)
  const arms = new THREE.Group(); arms.position.set(0, .55, 0); torso.add(arms);
  const hold = new THREE.Group(); arms.add(hold);
  root.userData = { body, legs, torso, arms, head, hold, phase: 0, team, fall: 0, sleeve: top, glove: T ? cm(0x141414) : skin, holdKey: '' };
  const marker = new THREE.Mesh(new THREE.ConeGeometry(.12, .22, 4), new THREE.MeshBasicMaterial({ color: T ? 0x2f6fd2 : 0xd2602f, fog: false }));
  marker.rotation.x = Math.PI; marker.position.y = 2.25; root.add(marker); root.userData.marker = marker;
  return root;
}
// Оружие в руках бойца (вид со стороны): item — готовая модель из buildGun/buildKnife/buildNade
export function setHeld(ch, item) {
  const u = ch.userData, hold = u.hold;
  for (const o of [...hold.children]) { hold.remove(o); o.traverse(m => { if (m.isMesh && m.geometry) m.geometry.dispose(); }); }
  const S = item.userData.hands && (item.userData.hands.knife || item.userData.hands.nade) ? 1 : 1.12;
  const g = new THREE.Group(); g.add(item); item.scale.setScalar(S);
  const h = item.userData.hands || {}, off = h.knife ? [.2, -.28, -.28] : h.nade ? [.2, -.2, -.25] : h.pistol ? [.04, -.02, -.42] : [.1, -.08, -.2];
  g.position.set(...off); hold.add(g);
  // руки от плеч к хватам
  const toArm = p => [p[0] * S + off[0], p[1] * S + off[1], p[2] * S + off[2]];
  const R = h.r ? toArm(h.r) : [.2, -.35, -.1], Lh = h.l ? toArm(h.l) : [-.2, -.4, -.05];
  for (const [sh, hand] of [[[.25, 0, 0], R], [[-.25, 0, 0], Lh]]) {
    const el = [(sh[0] + hand[0]) / 2 + Math.sign(sh[0]) * .05, (sh[1] + hand[1]) / 2 - .12, (sh[2] + hand[2]) / 2 + .02];
    limb(hold, sh, el, .12, u.sleeve, .13); limb(hold, el, hand, .1, u.sleeve, .11);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(.09, .1, .1), u.glove); gl.position.set(...hand); hold.add(gl);
  }
  hold.traverse(o => { if (o.isMesh) o.castShadow = true; });
}
export { GUN };
