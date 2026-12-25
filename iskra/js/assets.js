// Asset loading with real progress; models are quantised meshes baked in Blender.
import * as THREE from 'three';
import { SIZES } from './manifest.js';
const B = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;

export class Assets {
  constructor(opts) { this.o = opts; this.img = {}; this.tex = {}; this.geo = {}; this.buf = {}; this.done = 0; this.total = 1; this.pend = {}; this.emb = {}; }
  async _fetch(url, size) {
    for (let k = 0; ; k++) {
      let got = 0;
      try {
        const r = await fetch('assets/' + url); if (!r.ok) throw Error(r.status + ' ' + url);
        if (!r.body?.getReader) { const b = await r.arrayBuffer(); this.done += b.byteLength; this.onprog?.(this.done / this.total); return b; }
        const rd = r.body.getReader(), ch = [];
        for (; ;) { const { done, value } = await rd.read(); if (done) break; ch.push(value); got += value.length; this.done += value.length; this.onprog?.(Math.min(1, this.done / this.total)); }
        return await new Blob(ch).arrayBuffer();
      } catch (e) { this.done -= got; if (k >= 2) throw e; await new Promise(r => setTimeout(r, 600 * (k + 1))); }
    }
  }
  async image(name, { srgb = true, mip = true, wrap = true, big = false } = {}) {
    if (this.tex[name]) return this.tex[name];
    return this.pend[name] ||= (async () => {
      const b = await this._bytes(name), u = URL.createObjectURL(new Blob([b], { type: 'image/webp' })), im = new Image(); im.src = u; await im.decode();
      let src = im; const lim = big ? this.o.maxTex : 4096;
      if (im.width > lim) { const c = document.createElement('canvas'); c.width = lim; c.height = Math.round(im.height * lim / im.width); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); src = c; }
      const t = new THREE.Texture(src); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mip ? this.o.aniso : 1;
      if (wrap) t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; if (src !== im) URL.revokeObjectURL(u); return this.tex[name] = t;
    })();
  }
  /** small maps travel inside the mesh pack of their sector */
  async _bytes(name) { if (SIZES[name + '.webp']) return this._fetch(name + '.webp'); if (!this.emb[name]) await Promise.all(Object.values(this.pend).filter(p => p?.pack)); const e = this.emb[name]; if (!e) throw Error('no map ' + name); delete this.emb[name]; return B(e); }
  /** meshes that only some sectors need come in separate packs */
  pack(S) { return { city: 'city', ice: 'ice', armada: 'armada', cloud: 'cloud', forest: 'forest', sand: 'sand' }[S.world]; }
  async models(f = 'models') {
    if (f !== 'models' && this.pend[f + '.json']) return this.pend[f + '.json']; const p = this._models(f).catch(e => { this.pend[f + '.json'] = null; throw e; }); p.pack = 1; return this.pend[f + '.json'] = p;
  }
  async _models(f) {
    const j = JSON.parse(new TextDecoder().decode(await this._fetch(f + '.json')));
    Object.assign(this.emb, j._t); delete j._t; for (const [n, m] of Object.entries(j)) {
      const p16 = new Int16Array(B(m.p)), o8 = new Int8Array(B(m.o)), u16 = new Uint16Array(B(m.u)), k = m.s / 32767, N = m.n, p = new Float32Array(N * 3), o = new Float32Array(N * 3), u = new Float32Array(N * 2);
      for (let i = 0; i < N * 3; i++) { p[i] = p16[i] * k; o[i] = o8[i] / 127; } for (let i = 0; i < N * 2; i++)u[i] = u16[i] / 65535;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(o, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
      g.setIndex(new THREE.BufferAttribute(m.w === 4 ? new Uint32Array(B(m.i)) : new Uint16Array(B(m.i)), 1)); g.computeBoundingSphere(); this.geo[n] = g;
    }
  }
  async audio(name) { this.buf[name] = await this._fetch(name); }
  async json(name) { return JSON.parse(new TextDecoder().decode(await this._fetch(name))); }
  /** maps of one sector: sky, planets and set pieces */
  names(S) {
    const L = [[S.sky, { mip: false, wrap: false, big: true }, 'sky']]; for (const b of S.bodies || []) for (const n of { terra: ['terra_c', 'terra_n', 'terra_x'], giant: ['giant_c'], lava: ['lava_c', 'lava_n'], moon: ['moon'] }[b.type] || []) L.push([n, { srgb: n.endsWith('_c'), big: true }, n]);
    const P = (n, k) => { for (const q of k) L.push([`${n}_${q}`, { srgb: q === 'c', wrap: false }, `${n}_${q}`]); };
    if (S.world === 'city') for (const n of ['tower0', 'tower1', 'tower2', 'tower3', 'bridge']) P(n, 'cnm'); if (S.world === 'ice') { P('cliff0', 'cn'); P('cliff1', 'cn'); P('arch', 'cn'); } if (S.world === 'armada') for (const n of ['deck0', 'deck1', 'deck2', 'frigate']) P(n, 'cnm'); for (const [b, n] of [['spider', ['spider', 'legA', 'legB']], ['phoenix', ['phx', 'wingA', 'wingB']], ['goliath', ['goliath']]]) if (S.boss[0] === b) for (const q of n) P(q, 'cnm');
    if (S.world === 'cloud') { for (const n of ['isle0', 'isle1', 'fring']) P(n, 'cn'); for (const n of ['tree', 'temple', 'whale']) P(n, 'cnm'); } if (S.world === 'forest') for (const n of ['trunk', 'mush0', 'mush1', 'fern']) P(n, 'cnm'); if (S.world === 'sand') for (const n of ['obel', 'gatew', 'col_head', 'col_hand', 'col_body']) P(n, 'cnm'); if (S.boss[0] === 'dragon') for (const n of ['drg_head', 'drg_seg', 'drg_leg']) P(n, 'cnm'); if (S.boss[0] === 'moth') P('moth', 'cnm');
    if (S.world === 'sea') { P('spire', 'cn'); P('arch', 'cn'); } if (S.world === 'forge') for (const n of ['slab0', 'slab1', 'slab2', 'rib', 'girder']) P(n, 'cnm'); if (S.world === 'whales') P('whale', 'cnm'); if (S.boss[0] === 'levi') { P('levi_head', 'cnm'); P('levi_seg', 'cnm'); } if (S.boss[0] === 'core') { P('core', 'cnm'); P('shell', 'cnm'); } return L;
  }
  need(i) { return this.names(this.o.sectors[i]).map(n => n[0]).filter(n => SIZES[n + '.webp']); }
  async sector(i) { const T = {}, pk = this.pack(this.o.sectors[i]); await Promise.all([pk && this.models(pk), ...this.names(this.o.sectors[i]).map(([n, o, k]) => this.image(n, o).then(t => T[k] = t))]); return T; }
  /** GPU memory: keep only the maps of the current sector uploaded */
  evict(keep) { const k = new Set(Object.values(keep)); for (const [n, t] of Object.entries(this.tex)) if (/^(sky|terra|giant|lava|moon|spire|arch|slab|rib|girder|whale|levi|core|shell|tower|bridge|cliff|deck|frigate|spider|leg|phx|wing[AB]|goliath|isle|fring|tree|temple|trunk|mush|fern|obel|gatew|col_|drg_|moth)/.test(n) && !k.has(t)) t.dispose(); }

  /** painted-metal PBR material: packed map R=glow mask, G=roughness, B=metalness */
  material(n, { glow = '#ffffff', power = 6, env = 1, rim = '#6fa8ff', rimK = .5 } = {}) {
    const t = this.tex, m = new THREE.MeshStandardMaterial({ map: t[n + '_c'], normalMap: t[n + '_n'], roughnessMap: t[n + '_m'], metalnessMap: t[n + '_m'], roughness: 1, metalness: 1, envMapIntensity: env });
    const u = m.userData.u = { uGlow: { value: new THREE.Color(glow).multiplyScalar(power) }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color('#fff') }, uRim: { value: new THREE.Color(rim).multiplyScalar(rimK) }, uPaint: { value: new THREE.Color('#fff') }, uPaintK: { value: 0 }, uHeat: { value: 0 } };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uGlow,uFlashC,uRim,uPaint;uniform float uFlash,uPaintK,uHeat;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          {vec3 c=diffuseColor.rgb;float mx=max(c.r,max(c.g,c.b));float k=smoothstep(.45,.75,(c.r-c.b)/(mx+.001))*uPaintK;diffuseColor.rgb=mix(c,uPaint*(mx*1.35),k);}`)
        .replace('#include <emissivemap_fragment>', `{float gm=texture2D(roughnessMap,vRoughnessMapUv).r;totalEmissiveRadiance+=uGlow*gm*gm;
          float fr=pow(max(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),1e-5),3.);totalEmissiveRadiance+=uRim*fr*(1.-gm);totalEmissiveRadiance+=uFlashC*uFlash*(.35+fr*1.6);totalEmissiveRadiance+=vec3(1.,.16,.03)*uHeat*(.06+fr*1.5);}`);
    }; m.customProgramCacheKey = () => 'hull'; return m;
  }
  rockMaterial(i, color, rim) {
    const m = new THREE.MeshStandardMaterial({ map: this.tex[`rock${i}_c`], normalMap: this.tex[`rock${i}_n`], roughness: i === 3 ? .28 : .92, metalness: i === 3 ? .05 : .08, color, envMapIntensity: i === 3 ? 1.6 : .9 }); m.normalScale.set(.85, .85);
    const u = m.userData.u = { uRim: { value: new THREE.Color(rim) } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;').replace('#include <emissivemap_fragment>', `{float fr=pow(max(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),1e-5),2.6);totalEmissiveRadiance+=uRim*fr;}`); };
    m.customProgramCacheKey = () => 'rock'; return m;
  }
}
