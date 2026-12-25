// The fourth set of worlds: a sea of clouds, a glowing forest, a desert of time.
// Every entry has build / tick / free and runs with the World instance as `this`.
import * as THREE from 'three';
import { V3, col, clamp, lerp, smooth, damp, ADD, PREMUL, NOISE, SKYFN } from './gfx.js';
import { M, rnd } from './fx.js';
import { SEA, worldly, WU } from './worlds.js';
import { EXT, many, floor, fall, hash } from './worlds2.js';
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), TAU = Math.PI * 2, A = V3(), B = V3();

/** distance fades into the real sky behind the object, the foot of it sinks into cloud, mist or sand */
function airy(m, u, key, { emit = '', sway = '', pre = '', top = '' } = {}) {
  const p = m.onBeforeCompile; m.onBeforeCompile = s => {
    p?.(s); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifdef USE_INSTANCING\nattribute float aS;\n#endif\nvarying float vS;varying vec3 vW,vO;uniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvO=position;\n#ifdef USE_INSTANCING\nvS=aS;\n#else\nvS=.5;\n#endif\n${sway}`)
      .replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmvPosition=instanceMatrix*mvPosition;\n#endif\nvec4 wP=modelMatrix*mvPosition;vW=wP.xyz;mvPosition=viewMatrix*wP;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + SKYFN + 'varying float vS;varying vec3 vW,vO;uniform float uT,uHd,uFy,uFh,uFk;uniform vec3 uFc;' + pre)
      .replace('#include <opaque_fragment>', `{vec3 d=vW-cameraPosition;float D=length(d);d/=D;float q=D/uHd;vec3 hz=sky(normalize(vec3(d.x,max(d.y,.02),d.z)));outgoingLight=mix(outgoingLight,hz,1.-exp(-q*q));
        float lo=smoothstep(uFy+uFh,uFy,vW.y+(vn3(vec3(vW.xz*.12,uT*.15))-.5)*uFh*.9);outgoingLight=mix(outgoingLight,uFc,lo*uFk);${top}}\n#include <opaque_fragment>`);
    if (emit) s.fragmentShader = s.fragmentShader.includes('totalEmissiveRadiance+=uGlow*gm*gm;') ? s.fragmentShader.replace('totalEmissiveRadiance+=uGlow*gm*gm;', emit) : s.fragmentShader.replace('#include <emissivemap_fragment>', emit);
  }; m.customProgramCacheKey = () => 'airy-' + key; return m;
}
const AU = (w, S, o) => ({ tSky: w.gfx.skyU.tSky, uGain: w.gfx.skyU.uGain, uT: { value: 0 }, uHd: { value: S.hazeD || 700 }, uFy: { value: SEA - 1 }, uFh: { value: 6 }, uFk: { value: 1 }, uFc: { value: col(S.haze) }, ...o });
/** plain baked rock or leaves: colour and normal maps only */
const rock = (w, n, o = {}) => { const T = w.as.tex, m = new THREE.MeshStandardMaterial({ map: T[n + '_c'], normalMap: T[n + '_n'], roughness: .88, metalness: 0, envMapIntensity: .9, ...o }); m.normalScale.set(1.15, 1.15); return m; };

/** soft lit puffs that drift past; everything happens on the graphics card */
function mist(w, { n, y, s, x, gap = 0, len = 520, a, b, k, spin = .04, sun = 1 }) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const o = new Float32Array(n * 4), q = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const sd = Math.random() < .5 ? -1 : 1; o.set([sd * (gap + Math.pow(Math.random(), 1.3) * (x - gap)), R(y[0], y[1]), Math.random() * len, R(s[0], s[1])], i * 4); q.set([Math.random() * 4 | 0, R(TAU), Math.random(), R(.55, 1)], i * 4); }
  g.setAttribute('o', new THREE.InstancedBufferAttribute(o, 4)); g.setAttribute('q', new THREE.InstancedBufferAttribute(q, 4)); g.instanceCount = n;
  const u = { t: { value: w.as.tex.puff }, uD: { value: 0 }, uT: { value: 0 }, uA: { value: col(a) }, uB: { value: col(b) }, uK: { value: k }, uL: { value: len }, uFl: { value: 0 }, uSun: { value: w.gfx.sunDir }, uSunC: { value: w.gfx.sunCol }, uDim: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, ...PREMUL,
    vertexShader: `attribute vec4 o,q;uniform float uD,uT,uL;varying vec2 u;varying float v,al,h,c,s;void main(){u=position.xy*.5+.5;v=q.x;h=q.z;vec3 p=vec3(o.x,o.y,mod(o.z+uD,uL)-uL+14.);p.y+=sin(uT*.35+q.y)*.8;vec4 m=viewMatrix*vec4(p,1.);float a=q.y+uT*${spin.toFixed(3)}*(q.z-.5);c=cos(a);s=sin(a);m.xy+=mat2(c,s,-s,c)*position.xy*o.w*vec2(1.25,.8);float z=-m.z;al=smoothstep(5.,38.,z)*smoothstep(uL,uL*.62,z)*q.w;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 u;varying float v,al,h,c,s;uniform sampler2D t;uniform vec3 uA,uB,uSunC;uniform float uK,uFl,uDim;void main(){vec2 k=vec2(mod(v,2.),floor(v/2.));vec4 q=texture2D(t,(k+clamp(u,.015,.985))*.5);vec2 e=u*2.-1.;float ed=1.-smoothstep(.55,1.,length(e));float a=q.a*al*uK*ed;vec3 l=mix(uA,uB,clamp(q.r*1.15-.10+h*.15,0.,1.));gl_FragColor=vec4((l*uDim+vec3(.7,.8,1.)*uFl*(.4+h))*a,a);}`
  })); m.frustumCulled = false; m.renderOrder = 6; m.userData.own = 1; m.u = u; w.root.add(m); w.gfx.noMirror?.push(m); return m;
}
/** a grid that is fine at our feet and coarse at the horizon */
function disc(NR = 130, NA = 144, r0 = 2, k = 2600) {
  const g = new THREE.BufferGeometry(), P = [], I = []; for (let i = 0; i <= NR; i++) { const r = r0 * Math.pow(k, i / NR); for (let j = 0; j <= NA; j++) { const a = j / NA * TAU; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i && j) { const q = P.length / 3 - 1; I.push(q, q - NA - 1, q - 1, q - 1, q - NA - 1, q - NA - 2); } } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); return g;
}
function ground(w, S, height, shade, o = {}) {
  const u = w.gu = { tSky: w.gfx.skyU.tSky, uGain: w.gfx.skyU.uGain, uT: { value: 0 }, uD: { value: 0 }, uC: { value: V3() }, uSun: { value: w.gfx.sunDir }, uSunC: { value: w.gfx.sunCol }, uL: { value: col('#000') }, uLp: { value: V3() }, uShip: { value: V3() }, uSt: { value: 0 }, uP: { value: Array.from({ length: 8 }, () => V3(0, 0, -9e3)) }, ...o };
  const m = new THREE.Mesh(disc([90, 120, 150][w.gfx.q], [110, 144, 200][w.gfx.q]), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, vertexShader: NOISE + height + `uniform vec3 uC;uniform float uD;varying vec3 wp;varying vec2 q;void main(){vec3 p=position;p.x+=uC.x;p.z+=uC.z;q=vec2(p.x,p.z-uD);float d=length(position.xz);p.y=${SEA.toFixed(1)}+H(q,p.x,4.)*smoothstep(1500.,500.,d)-d*d*1.5e-6;wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: NOISE + SKYFN + height + `varying vec3 wp;varying vec2 q;uniform vec3 uSun,uSunC,uL,uLp,uShip,uP[8];uniform float uT,uD,uSt;\n` + shade
  })); m.frustumCulled = false; m.userData.own = 1; w.root.add(m); return m;
}
/** one obstacle or gate */
function bump(w, o, z0, g) {
  const p = g.p; if (o.gate) { if (z0 < 0 && o.z >= 0) { const r = Math.hypot(p.x - o.x, p.y - o.y); if (r < o.ri) { g.boostT = 1.2; g.addScore(300); g.up(3); w.snd.play('ring'); g.ui.toast(o.say || 'Сквозь кольцо!'); g.stat('arch'); g.gfx.shock(g.pos, .5); } else if (r < o.ro && p.inv <= 0) { g.hurt(24, A.set(p.x, p.y, 0)); w.fx.sparks(g.pos, 22, 22, '#ffc090', 4); } } return; }
  if (o.z < -o.rz * 1.8 || z0 > o.rz * 1.8 || p.y > (o.top ?? 1e3)) return; const dy = o.ry ? (p.y - o.y) / (o.ry + .8) : 0, d = Math.hypot((p.x - o.x) / (o.rx + .8), dy, o.z / (o.rz + .8));
  if (d < 1) { if (!o.done && p.inv <= 0) { o.done = 1; g.hurt(26, A.set(o.x, p.y, 0)); p.tx += (p.x > o.x ? 1 : -1) * 6; w.fx.sparks(g.pos, 22, 22, '#ffc090', 4); w.fx.puffs(g.pos, 6, 9, w.S.dust || '#a07860', .4, 2.4, .8, 40); } } else if (!o.nr && !o.done && o.z > 0 && d < 1.55) { o.nr = 1; g.near(); }
}
function props(w, dt, spd, g, put) { for (const o of w.props) { const z0 = o.z; o.z += spd * dt; put(o); if (o.hit && g.state === 'play' && g.p.alive) bump(w, o, z0, g); } w.props = w.props.filter(o => o.z < 60); }
const light = (w, u) => { const L = w.gfx.pts[1]; u.uL.value.copy(L.color).multiplyScalar(Math.min(3, L.intensity * .012)); u.uLp.value.copy(L.position); };
const follow = (w, m, u) => { const c = w.gfx.cam.position; if (u.uC) u.uC.value.copy(c); else { m.position.x = c.x; m.position.z = c.z - 900; } u.uT.value = w.t; u.uD.value = w.dist % 40960; };

/** a leaning funnel of dust or storm cloud */
function funnel(w, c1, c2, k) {
  const u = { uT: { value: 0 }, uA: { value: col(c1) }, uB: { value: col(c2) }, uK: { value: k }, uFl: { value: 0 } }, m = new THREE.Mesh(new THREE.CylinderGeometry(1, .16, 1, 40, 30, true).translate(0, .5, 0), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...PREMUL,
    vertexShader: `uniform float uT;varying vec2 p;varying vec3 n,v;void main(){p=uv;vec3 q=position;float h=q.y;q.xz*=.25+pow(max(h,1e-5),1.7)*.95+.06*sin(h*17.-uT*3.);q.x+=sin(h*3.2+uT*.7)*.30*h+h*h*.35;q.z+=cos(h*2.6+uT*.5)*.25*h;vec4 w=modelMatrix*vec4(q,1.);n=normalize(vec3(position.x,.1,position.z));v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: NOISE + `varying vec2 p;varying vec3 n,v;uniform float uT,uK,uFl;uniform vec3 uA,uB;void main(){float a=p.x*6.2832;vec2 c=vec2(cos(a+p.y*7.-uT*2.4),sin(a+p.y*7.-uT*2.4));float f=fbm3(vec3(c*1.6,p.y*5.-uT*.8));float g=vn3(vec3(c*4.,p.y*22.-uT*2.));float e=pow(abs(dot(normalize(n),v)),1.3);float al=smoothstep(.30,.72,f*.8+g*.25)*e*smoothstep(0.,.05,p.y)*smoothstep(1.,.55,p.y)*uK;vec3 k=mix(uA,uB,clamp(f*1.4-.2+n.x*.25,0.,1.))+vec3(.6,.75,1.)*uFl*g;gl_FragColor=vec4(k*al,al);}`
  })); m.frustumCulled = false; m.renderOrder = 5; m.userData.own = 1; m.u = u; w.root.add(m); return m;
}

export const EXT3 = {
  // ---- a sea of clouds with islands in the sky -------------------------------------------------
  cloud: {
    build(S) {
      const w = this, u = this.au = AU(this, S, { uFy: { value: SEA - 2 }, uFh: { value: 8 }, uFc: { value: col('#dfe4f4') } }), q = this.gfx.q; this.inst = {}; this.storm = 0; this.stT = 0;
      this.gr = ground(this, S, `
        float pf(vec2 p){vec2 i=floor(p),f=fract(p);float a=0.;for(int y=0;y<=1;y++)for(int x=0;x<=1;x++){vec2 g=vec2(x,y);float r=h21(i+g);vec2 o=g+(vec2(r,fract(r*57.3))-.5)*.5-f;float d=dot(o,o);a=max(a,(1.-d*1.15)*(.55+.45*fract(r*91.7)));}return a;}
        float H(vec2 q,float x,float o){vec2 w=vec2(vn2(q*.04),vn2(q*.04+9.))*6.;float h=vn2(q*.011)*7.-6.4;h+=pf((q+w)*.026)*5.6;h+=pf((q+w)*.063+3.7)*3.0*step(2.,o);h+=pf(q*.16+w*.05+1.3)*1.25*step(3.,o);h+=pf(q*.39+5.3)*.42*step(5.,o);h+=smoothstep(24.,120.,abs(x))*vn2(q*.016+9.)*13.;return h;}`,
        `void main(){vec3 V=cameraPosition-wp;float D=length(V);V/=D;float e=.35+D*.006;float h=H(q,wp.x,6.);vec2 g=vec2(H(q+vec2(e,0.),wp.x+e,6.)-h,H(q+vec2(0.,e),wp.x,6.)-h)/e;vec3 N=normalize(vec3(-g.x,1.05,-g.y));
          vec2 sd=normalize(uSun.xz);float sl=uSun.y/length(uSun.xz);float sh=0.;for(int i=1;i<=5;i++){float k=float(i*i)*1.7+1.;sh=max(sh,(H(q+sd*k,wp.x+sd.x*k,3.)-h-k*sl*.8)/(1.5+k*.35));}sh=1.-smoothstep(.0,1.,sh)*.82;
          float df=pow(clamp(dot(N,uSun)*.62+.38,0.,1.),1.35)*sh;float hh=clamp((h+4.)/13.,0.,1.);vec3 up=sky(vec3(0.,1.,0.)),sd2=skyH(V);vec3 amb=mix(up*vec3(.46,.62,1.0)*.80,sd2*vec3(.72,.80,1.),.34)*(.20+.62*hh);
          float bk=pow(max(0.,dot(-V,uSun)),6.);float rim=pow(abs(1.-max(dot(N,V),0.)),2.);vec3 c=amb+uSunC*vec3(1.,.90,.74)*(pow(max(df,1e-5),1.5)*.74+bk*rim*(.35+hh)*.8);
          vec3 dk=mix(vec3(.050,.060,.090),vec3(.16,.18,.25),hh*.8+df*.4);c=mix(c,dk,uSt);vec3 l=uLp-wp;c+=uL*exp(-dot(l,l)*.0011)*.5;for(int i=0;i<4;i++){vec3 o=uP[i];if(o.z<=0.)continue;vec2 d=wp.xz-o.xy;c+=vec3(.55,.72,1.)*o.z*exp(-dot(d,d)*.00022)*(.25+1.2*(1.-hh)+vn2(q*.12));}
          float s=length((wp.xz-vec2(uShip.x,-10.))*vec2(1.,.35));c*=1.-.35*uShip.y*exp(-s*s*.03);
          vec3 far=sky(-V);c=mix(c,far,smoothstep(260.,1150.,D));gl_FragColor=vec4(c,1.);}`);
      const stone = `{vec3 Nw=inverseTransformDirection(normal,viewMatrix);totalEmissiveRadiance+=diffuseColor.rgb*vec3(.16,.19,.28)*(.5-.5*Nw.y);}`;
      for (const [n, N] of [['isle0', 26], ['isle1', 26], ['fring', 6]]) this.inst[n] = many(w, this.as.geo[n], airy(rock(w, n), u, 'isle', { emit: stone }), N);
      this.inst.tree = many(w, this.as.geo.tree, airy(this.as.material('tree', { power: 0, rimK: .05, env: 1 }), u, 'tree', { sway: '{float k=max(0.,transformed.y-1.);transformed.x+=sin(uT*1.3+vS*40.)*.02*k*k*.3;}', emit: '{vec3 L=normalize((viewMatrix*vec4(uSunD,0.)).xyz);float b=pow(max(0.,dot(-normalize(vViewPosition),-L)),2.)*.6;totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,1.1,.5)*b*step(.03,diffuseColor.g-diffuseColor.r*.9);}', pre: 'uniform vec3 uSunD;' }), [26, 44, 70][q]);
      u.uSunD = { value: this.gfx.sunDir };
      this.inst.temple = many(w, this.as.geo.temple, airy(this.as.material('temple', { glow: '#ffd27a', power: 5, rimK: .05, env: 1 }), u, 'temple'), 8);
      this.inst.water = many(w, new THREE.PlaneGeometry(1, 1, 6, 18).translate(0, -.5, 0), new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: true, side: THREE.DoubleSide, ...PREMUL,
        vertexShader: 'attribute float aS;varying vec2 p;varying float s,d;void main(){p=uv;s=aS;vec3 q=position;float k=1.-uv.y;q.x*=.6+k*.9;q.z+=sqrt(k)*2.4+cos(q.x*3.)*.3;vec4 a=viewMatrix*modelMatrix*instanceMatrix*vec4(q,1.);d=-a.z;gl_Position=projectionMatrix*a;}',
        fragmentShader: NOISE + 'varying vec2 p;varying float s,d;uniform float uT,uHd;void main(){float k=1.-p.y;float x=p.x*7.+s*30.;float n=vn2(vec2(x,k*3.-uT*1.7))*.55+vn2(vec2(x*3.1,k*9.-uT*3.6))*.45;float e=smoothstep(0.,.18,p.x)*smoothstep(1.,.82,p.x);float a=smoothstep(.25+k*.25,.75,n+.22-k*.12)*e*smoothstep(1.,.45,k)*smoothstep(0.,.03,k)*.85*exp(-pow(abs(d/uHd),2.));gl_FragColor=vec4(vec3(.86,.94,1.)*(.55+.55*n)*a,a);}'
      }), 14, 4);
      this.ps = mist(this, { n: [26, 60, 90][q], y: [SEA - 5, SEA + 2.5], s: [9, 24], x: 130, gap: 5, len: 430, a: '#8495c9', b: '#fff2e0', k: .85 }); this.pt = mist(this, { n: [6, 12, 18][q], y: [16, 52], s: [16, 40], x: 170, gap: 34, len: 520, a: '#93a5d2', b: '#fffaf0', k: .5 });
      this.wv = Array.from({ length: 2 }, (_, i) => { const uu = WU({ uPh: { value: i * 3 }, uHz: { value: col('#c3cfea') }, uHd: { value: 620 } }), m = new THREE.Mesh(this.as.geo.whale, worldly(this.as.material('whale', { glow: '#bfe6ff', power: 1.6, rim: '#cfe0ff', rimK: .25, env: 1.1 }), uu, { haze: 1, swim: 1, key: 'skywhale' })); m.frustumCulled = false; m.visible = false; this.root.add(m); return { m, u: uu, t: -3 - i * 9, s: i ? 1 : -1 }; });
      this.fu = funnel(this, '#1a2030', '#5a6a8c', .9); this.fu.visible = false; this.birds = Array.from({ length: 3 }, () => ({ x: R(-60, 60), y: R(6, 30), z: -R(100, 500), n: 7 + R(7) | 0, p: R(9) }));
    },
    restart() { this.dist = 0; this.storm = 0; this.stT = 0; },
    stack(x, s = 1.4) { const k = .36 * s, y = R(-4.5, 5.5); this.props.push({ n: Math.random() < .5 ? 'isle0' : 'isle1', x, y: y + 2, z: -760, s: k, ry: 9 * k, rx: 9.5 * k, rz: 10 * k, a: R(TAU), hit: 1, tr: 1 }); },
    arch(x = 0, s = 1) { this.props.push({ n: 'fring', x, y: R(-3, 2.5), z: -760, s, ri: 8.7 * s, ro: 12.4 * s, a: 0, hit: 1, gate: 1 }); },
    tick(dt, spd, g) {
      const t = this.t, F = this.fx, p = g.p, I = this.inst, u = this.gu, X = this.gfx; follow(this, this.gr, u); light(this, u); this.au.uT.value = t; this.ps.u.uD.value = this.pt.u.uD.value = this.dist % (430 * 520); this.ps.u.uT.value = this.pt.u.uT.value = t;
      const st = this.storm = damp(this.storm, g.bossOn && g.state === 'play' ? 1 : 0, .55, dt); u.uSt.value = st * .93; X.skyU.uGain.value = this.S.gain * lerp(1, .20, st); X.sunL.intensity = this.S.sunPow * lerp(1, .32, st); X.sun.visible = st < .5; this.au.uFc.value.set('#dfe4f4').lerp(A.set(0, 0, 0) && col('#141a28'), st); this.ps.u.uDim.value = this.pt.u.uDim.value = lerp(1, .11, st); this.fu.visible = st > .05; this.fu.u.uK.value = st * .9; this.fu.u.uT.value = t; this.fu.position.set(-150, SEA - 8, -420); this.fu.scale.set(120, 260, 120); X.scene.environmentIntensity = lerp(1, .38, st);
      // lightning inside the clouds
      this.fl ||= 0; if (st > .3) { this.stT -= dt; if (this.stT < 0) { this.stT = R(.7, 3); const i = Math.random() * 4 | 0, v = u.uP.value[i]; v.set(R(-150, 150), -R(60, 420), R(.8, 2)); this.bolt = 1; X.skyU.uFd.value.set(v.x / 300, .2, -1).normalize(); if (Math.random() < .55) { this.zap = { a: V3(v.x, 130, v.y), b: V3(v.x + R(-30, 30), SEA, v.y + R(-20, 20)), t: 0, s: R(9) }; } if (Math.random() < .5) this.snd.play('thunder', { v: .45, r: R(.8, 1.25) }); } } this.bolt = damp(this.bolt || 0, 0, 5, dt); for (const v of u.uP.value) if (v.z > -100) v.z = v.z < .02 ? -9e3 : v.z * Math.exp(-dt * 4); X.skyU.uFlash.value.set('#a9c8ff').multiplyScalar(this.bolt * (.6 + .4 * Math.sin(t * 66)) * .55 * st); this.ps.u.uFl.value = this.pt.u.uFl.value = this.fu.u.uFl.value = this.bolt * st * .5; if (this.zap) { const z = this.zap; z.t += dt; const k = 1 - z.t / .3; if (k <= 0) this.zap = null; else { F.beam(z.a, z.b, 9, '#a8c8ff', 1.7 * k, M.ARC, z.s); F.spr(z.b, 30, '#9fc0ff', k); } }
      for (const n in I) I[n].count = 0; const ST = 62, r0 = Math.floor(this.dist / ST), z0 = this.dist - r0 * ST;
      const isle = (n, x, y, z, s, a, h, big) => { I[n].put(x, y, z, s, s, a, h); if (z < -430) return; const c = Math.cos(a), si = Math.sin(a), N = big ? 5 : 2; for (let i = 0; i < N; i++) { const e = hash(h * 91 + i * 3.3) * TAU, r = (big ? 1.5 : 1) + hash(h * 57 + i * 7.1) * 5.6, lx = Math.cos(e) * r, lz = Math.sin(e) * r, q = Math.pow(r / 10, 1.25), ts = (.42 + hash(h * 33 + i) * .4) * (big ? 1 : 1.5); I.tree.put(x + (lx * c + lz * si) * s, y + (2.2 * (1 - q * q) - .1) * s, z + (-lx * si + lz * c) * s, ts * s, ts * s, e, hash(i + h * 9)); } };
      for (let k = -1; k < 17; k++) for (const s of [-1, 1]) { const row = r0 + k, h = hash(row * 7.3 + s * 3.1), h2 = hash(row * 3.7 + s * 11.3), h3 = hash(row * 9.1 + s * 2.3), z = z0 - k * ST + h3 * 26; if (h > .88) continue; const big = 1.1 + h2 * h2 * 2.6, x = s * (31 + big * 9 + h * 74), y = SEA + 9 + h3 * 38 + big * 3, n = h3 < .5 ? 'isle0' : 'isle1', a = h * TAU; isle(n, x, y, z, big, a, h2, 1); if (hash(row * 1.7 + s) < .22) { I.temple.put(x, y + 1.6 * big, z, big * .62, big * .62, a, h); } if (hash(row * 2.3 + s * 5) < .42) { const e = -s * .9, dx = Math.sin(e) * 8.6 * big, dz = Math.cos(e) * 8.6 * big; I.water.put(x + dx, y + .5 * big, z + dz, big * 3.4, 30 + big * 9, e, h2); } }
      props(this, dt, spd, g, o => { if (o.n === 'fring') { I.fring.put(o.x, o.y, o.z, o.s, o.s, 0, .5, 0, Math.sin(t * .2 + o.x) * .1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * .6; F.spr(A.set(o.x + Math.cos(a) * 8.7 * o.s, o.y + Math.sin(a) * 8.7 * o.s, o.z + 1), 1.1, '#ffe2a0', .8); } } else isle(o.n, o.x, o.y - 2 * o.s, o.z, o.s, o.a, .37 + o.a * .05, 0); });
      // whales that swim in the clouds
      for (const w of this.wv) { w.t += dt; if (w.t > 11) { w.t = -R(6, 14); w.s *= -1; w.x = w.s * R(44, 90); w.k = R(2.6, 4); w.z = -R(300, 420); if (this.S && g.state !== 'menu') this.snd.play('whale', { v: .3, r: R(.8, 1.1), p: w.s * .6 }); } w.m.visible = w.t > 0; if (w.t <= 0) continue; const k = w.t / 11, y = SEA - 22 + 54 * Math.sin(Math.PI * k); w.z ??= -340; w.x ??= w.s * 60; w.k ??= 3; w.z += spd * .35 * dt; w.m.position.set(w.x - w.s * k * 26, y, w.z); const an = Math.cos(Math.PI * k); w.m.rotation.set(an * .75, w.s * .5, w.s * .18); w.m.scale.setScalar(w.k); w.u.uT.value = t * 1.5; if (Math.abs(y - SEA) < 9 && w.z > -400) for (let i = 0; i < 2; i++) F.puffs(A.set(w.x - w.s * k * 26 + R(-9, 9), SEA + R(-2, 2), w.z + R(-14, 14)), 1, 5, '#cdd6f2', .25 * (1 - st * .8), 9, 1.6, spd * .6); }
      // flocks
      for (const b of this.birds) { b.z += (spd - 26) * dt; b.x += Math.sin(t * .3 + b.p) * dt * 5; if (b.z > 20) { b.z = -R(400, 560); b.x = R(-70, 70); b.y = R(4, 34); } if (st > .5) continue; for (let i = 0; i < b.n; i++) { const c = i - (b.n - 1) / 2, x = b.x + c * 3.2 + Math.sin(t + i) * .4, y = b.y + Math.sin(t * .8 + i * 1.7) * .5, z = b.z + Math.abs(c) * 3.4, f = Math.sin(t * 7 + i * 1.3) * .55; for (const s of [-1, 1]) { A.set(x, y, z); B.set(x + s * 1.35, y + f, z + .5); F.beam(A, B, .16, '#fffdf4', .8, M.TRAIL, .4); } } }
      const low = smooth(-3.2, -7.4, p.y) * (p.alive ? 1 : 0); u.uShip.value.set(p.x, low, 0); if (low > .1 && g.state !== 'menu') for (const s of [-1, 1]) if (Math.random() < low * dt * 50) F.puffs(A.set(p.x + s * R(1.4, 3.4), SEA + 2, -R(0, 8)), 1, 3, st > .5 ? '#56688e' : '#e8ecff', .3 * low, 2.6, .8, spd * .8);
      if (Math.random() < dt * 8 && st < .4) F.part(R(-30, 30), R(-10, 16), -R(60, 150), R(-1, 1), R(-1, .4), 0, 2.4, .12, .06, '#fff2c8', 1.2, 0, 0, spd * .9);
      for (const q of [...g.bul, ...g.bolts]) if (q.p.y < SEA - 3) { q.dead = true; if (q.p.z > -160) F.puffs(q.p, 2, 4, '#dfe6ff', .3, 2.6, .7, spd * .7); } for (const n in I) I[n].done();
    },
    free() { this.gfx.scene.environmentIntensity = 1; this.fu = null; }
  },

  // ---- a drowned forest that glows in the dark -------------------------------------------------
  forest: {
    build(S) {
      const w = this, q = this.gfx.q, k = [.5, .8, 1][q]; floor(w, S, false); this.gfx.mirY = SEA; this.inst = {}; const u = this.au = AU(this, S, { uFy: { value: SEA - .5 }, uFh: { value: 3.2 }, uFk: { value: .5 }, uFc: { value: col('#0b3a3c') }, uC1: { value: col('#2fe6c8') }, uC2: { value: col('#a066ff') }, uC3: { value: col('#ffb45a') }, uBt: { value: 0 } });
      const glow = p => `{vec3 gc=mix(mix(uC1,uC2,smoothstep(.35,.65,vS)),uC3,step(.86,vS));float br=.72+.28*sin(uT*.9+vS*50.+vW.z*.03);float wv=pow(fract(vW.y*.035-uT*.16+vS*3.),5.);totalEmissiveRadiance+=gc*gm*gm*${p}*(br+wv*2.2+uBt*1.4);}`, pre = 'uniform vec3 uC1,uC2,uC3;uniform float uBt;';
      const mt = (n, p, sway = '') => airy(this.as.material(n, { rimK: .16, rim: S.accent, env: 1.1 }), u, n === 'fern' ? 'fern' : 'glow' + p, { emit: glow(p), pre, sway, top: n === 'trunk' ? 'outgoingLight=mix(outgoingLight,hz,smoothstep(56.,86.,vO.y+vn2(vO.xz*2.)*6.)*smoothstep(14.,24.,vW.y));' : '' });
      for (const [n, N, p] of [['trunk', 84, '2.6'], ['mush0', 16 * k, '6.5'], ['mush1', 12 * k, '5.5']]) this.inst[n] = many(w, this.as.geo[n], mt(n, p), Math.round(N)); this.inst.fern = many(w, this.as.geo.fern, mt('fern', '4.5', '{float k=max(0.,transformed.y);transformed.x+=sin(uT*1.1+vS*40.+k*.3)*.035*k;}'), Math.round(20 * k));
      // vines with drops of light
      this.inst.vine = many(w, new THREE.PlaneGeometry(1, 1, 1, 24).translate(0, -.5, 0), new THREE.ShaderMaterial({
        uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD,
        vertexShader: 'attribute float aS;uniform float uT;varying vec2 p;varying float s,d,L;void main(){p=uv;s=aS;float k=1.-uv.y;vec4 a=modelMatrix*instanceMatrix*vec4(0.,position.y,0.,1.);L=length(instanceMatrix[1].xyz);a.x+=sin(uT*.7+s*40.+k*3.)*k*k*2.2;a.z+=cos(uT*.6+s*30.+k*2.)*k*k*1.5;a=viewMatrix*a;d=-a.z;a.x+=position.x*1.3;gl_Position=projectionMatrix*a;}',
        fragmentShader: NOISE + 'varying vec2 p;varying float s,d,L;uniform float uT,uHd;uniform vec3 uC1,uC2,uC3;void main(){float k=1.-p.y,x=(p.x-.5)*2.;float y=k*L*.8+s*9.;float c=floor(y),f=fract(y)-.5;float h=h11(c+s*70.);float r=length(vec2((x-(h-.5)*.5)*1.6,f*1.5));float on=step(.42,h);float tw=.6+.4*sin(uT*(1.+h*2.)+h*40.);vec3 g=mix(uC1,uC2,step(.55,s))*(exp(-x*x*260.)*.16+on*tw*(exp(-r*r*26.)*1.5+exp(-r*r*5.)*.22));float e=exp(-pow(abs((k-.985)*L*.7),2.)-x*x*5.);g+=uC3*e*1.8;gl_FragColor=vec4(g*exp(-pow(abs(d/(uHd*.8)),2.))*smoothstep(3.,20.,d)*smoothstep(1.,.8,abs(x)),0.);}'
      }), [30, 60, 90][q], 5);
      fall(w, true, [260, 620, 1100][q], '#8dffe0'); this.faU.uK.value = 1.5; this.mi = mist(this, { n: [10, 22, 34][q], y: [SEA + 1, SEA + 9], s: [12, 30], x: 90, gap: 9, len: 420, a: '#042428', b: '#1c7a74', k: .34 }); this.shafts = Array.from({ length: 6 }, (_, i) => ({ z: -60 - i * 90, x: R(-34, 34), w: R(5, 12), a: R(-.2, .2) })); this.land = [];
    },
    restart() { this.dist = 0; },
    stack(x, s = 1.4) { const k = .36 * s; this.props.push({ n: 'trunk', x, y: 0, z: -760, s: k, sy: .8, rx: 4.6 * k, rz: 4.6 * k, a: R(TAU), lean: R(-.10, .10), hit: 1 }); },
    arch(x) { EXT3.forest.stack.call(this, x - 9, 1.2); EXT3.forest.stack.call(this, x + 9, 1.2); },
    tick(dt, spd, g) {
      const t = this.t, F = this.fx, p = g.p, I = this.inst, u = this.flU; follow(this, this.fl, u); light(this, u); this.au.uT.value = t; this.mi.u.uT.value = t; this.mi.u.uD.value = this.dist % (420 * 500); this.au.uBt.value = damp(this.au.uBt.value, g.bossOn ? .5 : 0, 1, dt); const low = smooth(-3.8, -7.2, p.y) * (p.alive ? 1 : 0); u.uShip.value.set(p.x, low, 0);
      for (const n in I) I[n].count = 0; const near = [], ST = 47, r0 = Math.floor(this.dist / ST), z0 = this.dist - r0 * ST;
      for (let k = -1; k < 14; k++) for (const s of [-1, 1]) {
        const row = r0 + k, h = hash(row * 7.3 + s * 3.1), h2 = hash(row * 3.7 + s * 11.3), h3 = hash(row * 9.1 + s * 2.3), z = z0 - k * ST; for (let j = 0; j < 3; j++) { const e = hash(row * 5.1 + s * 7.7 + j * 13.3), x = s * (33 + j * 34 + e * 17), tz = z + e * 30 - j * 8, sc = .72 + h * .5 + j * .28; I.trunk.put(x, SEA - .5, tz, sc, sc * (.9 + e * .3), e * TAU, e, (e - .5) * .1, (h - .5) * .12); if (!j && tz > -230) near.push([x, tz, 5.6 * sc]); }
        if (h2 < .40) { const x = s * (24 + h * 9), sc = .55 + h3 * .85; I.mush0.put(x, SEA - .6, z + 20, sc, sc, h * TAU, h3, 0, -s * .08); if (z > -230) near.push([x, z + 20, 1.8 * sc]); } else if (h2 < .66) { const x = s * (18.5 + h * 7), sc = .45 + h3 * .7; I.mush1.put(x, SEA - .5, z + 16, sc, sc, h * TAU, h3); if (z > -200) near.push([x, z + 16, 4 * sc]); }
        if (h3 > .30 && z > -380) I.fern.put(s * (19 + h2 * 15), SEA - .4, z + 34 * h, .55 + h2 * .7, .55 + h2 * .6, h2 * TAU, h * .8); for (let j = 0; j < 3; j++) { const e = hash(row * 2.1 + s * 4.7 + j * 9.3); I.vine.put(s * (7 + e * 36 + j * 6), 58, z - e * 40, 1, 24 + hash(e * 77) * 28, 0, e); }
      }
      for (const o of this.obs) { const zp = o.z; o.z += spd * dt; o.a += o.w * dt; const x = -Math.sin(o.a) * o.off, y = Math.cos(o.a) * o.off, L = 24; I.trunk.put(x - Math.cos(o.a) * -L, y - Math.sin(o.a) * -L, o.z, .46, .52, 0, .2, 0, o.a + Math.PI / 2); this.bar(o, zp, g, 2.5); } this.obs = this.obs.filter(o => o.z < 34);
      props(this, dt, spd, g, o => { I.trunk.put(o.x, SEA - .5, o.z, o.s, o.s * o.sy, o.a, .7, 0, o.lean); if (o.z > -300) near.push([o.x, o.z, 5 * o.s]); }); near.sort((a, b) => b[1] - a[1]); u.uP.value.forEach((v, i) => near[i] && near[i][1] < 30 ? v.set(near[i][0], near[i][1], near[i][2]) : v.set(0, 0, -9e3));
      for (const s of this.shafts) { s.z += spd * dt; if (s.z > 10) { s.z -= 560; s.x = R(-36, 36); } A.set(s.x + s.a * 60, 74, s.z); B.set(s.x - s.a * 20, SEA + 1, s.z); F.beam(A, B, s.w, '#9fffe0', .085 * smooth(0, -40, s.z) * smooth(-560, -300, s.z), M.TRAIL, .45); }
      EXT.wind.call(this, dt, spd, Math.sin(t * .23) * 1.6, .5, 1); for (let i = 0; i < 2; i++) if (Math.random() < dt * 22) F.part(R(-34, 34), R(SEA + 2, 14), -R(40, 200), R(-3, 3), R(-1, 2), 0, R(1.5, 3), .13, .05, Math.random() < .3 ? '#ffc46a' : '#7dffd8', 3, 0, 0, spd * .92);
      if (low > .1 && g.state !== 'menu') for (const s of [-1, 1]) if (Math.random() < low * dt * 70) F.part(p.x + s * R(1, 3.4), SEA + .3, -R(2, 9), s * R(2, 8), R(5, 12) * low, 0, R(.4, .8), .2, .7, '#5affd8', .4, 1.5, 0, spd * .8); for (const q of [...g.bul, ...g.bolts]) if (q.p.y < SEA) { q.dead = true; if (q.p.z > -160) this.splash(q.p, .35, '#6affdc'); } for (const n in I) I[n].done();
    },
    free() { }
  },

  // ---- a desert under two suns -----------------------------------------------------------------
  sand: {
    build(S) {
      const w = this, q = this.gfx.q, u = this.au = AU(this, S, { uFy: { value: SEA - .6 }, uFh: { value: 4.2 }, uFk: { value: .92 }, uFc: { value: col('#a8623c') } }); this.inst = {};
      this.gr = ground(this, S, `
        float dn(float x){x=fract(x);float a=x<.68?x/.68:(1.-x)/.32;return a*a*(3.-2.*a);}
        float H(vec2 q,float x,float o){float sd=smoothstep(13.,74.,abs(x));float w=vn2(q*.013)*3.2+vn2(q*.031+7.)*.9;float a=dn(q.y*.017+q.x*.006+w*.55);float b=dn(q.x*.021-q.y*.008+w*.7+.3);float h=a*(1.1+sd*8.*(.35+vn2(q*.007+4.)))+b*sd*sd*7.*vn2(q*.009+1.)+sd*4.5-1.4;return h;}`,
        `uniform vec3 uSun2,uSun2C;void main(){vec3 V=cameraPosition-wp;float D=length(V);V/=D;float e=.30+D*.004;float h=H(q,wp.x,4.);vec2 g=vec2(H(q+vec2(e,0.),wp.x+e,4.)-h,H(q+vec2(0.,e),wp.x,4.)-h)/e;float sl=length(g);
          vec2 wd=normalize(vec2(.35,1.));float fw=max(length(dFdx(q)),length(dFdy(q)));float rp=dot(q,wd)*2.6+vn2(q*.22)*7.+vn2(q*.9)*1.2;float r1=cos(rp)*smoothstep(.9,.15,fw*2.6);float r2=cos(rp*2.7+vn2(q*1.7)*3.)*smoothstep(.5,.08,fw*7.);g+=wd*(r1*.20+r2*.09)*smoothstep(.9,.2,sl);g+=(vec2(vn2(q*9.),vn2(q*9.+31.))-.5)*.16*smoothstep(.12,.02,fw);
          vec3 N=normalize(vec3(-g.x,1.,-g.y));vec2 sd=normalize(uSun.xz);float ss=uSun.y/length(uSun.xz);float sh=0.;for(int i=1;i<=6;i++){float k=float(i*i)*1.5;sh=max(sh,(H(q+sd*k,wp.x+sd.x*k,4.)-h-k*ss-.15)/(.35+k*.05));}for(int i=0;i<8;i++){vec3 o=uP[i];if(o.z<=0.)continue;vec2 d=wp.xz-o.xy;float al=-dot(d,sd);float ac=abs(d.x*sd.y-d.y*sd.x);sh=max(sh,smoothstep(o.z*1.15,o.z*.75,ac)*smoothstep(-1.,1.,al)*smoothstep(o.z*26.,o.z*10.,al)*.9);}sh=1.-clamp(sh,0.,1.)*.88;
          float d1=max(dot(N,uSun),0.)*sh,d2=max(dot(N,uSun2),0.);vec3 al=mix(vec3(.78,.42,.23),vec3(.95,.60,.36),vn2(q*.05)*.6+.4*vn2(q*1.3));al=mix(al,vec3(.62,.28,.20),smoothstep(.25,.8,sl)*.35);vec3 up=sky(vec3(0.,1.,0.)),hz=skyH(V);
          vec3 c=al*(uSunC*d1*2.7+uSun2C*d2*1.3+up*1.9*(.6+.4*N.y)+hz*.22);float gz=pow(max(1.-max(dot(N,V),0.),1e-5),4.);c+=hz*gz*.30*sh;
          vec2 gq=q*5.;vec2 id=floor(gq);float hs=h21(id);float tw=pow(h21(id+floor(vec2(V.x*50.+V.y*30.,V.z*50.))),8.);float gl=step(.93,hs)*tw*smoothstep(80.,8.,D)*smoothstep(.45,.0,length(fract(gq)-.5));c+=(uSunC*3.+vec3(.4))*gl*3.*sh;vec3 Hh=normalize(uSun+V);c+=uSunC*pow(max(dot(N,Hh),0.),60.)*.8*sh;
          float ds=fbm2(vec2(q.x*.045+uT*.55,q.y*.30-uT*2.1));float st=smoothstep(.52,.78,ds)*smoothstep(330.,20.,D);c=mix(c,hz*.75+uSunC*.18,st*.30);vec3 l=uLp-wp;c+=al*uL*exp(-dot(l,l)*.0016)*1.1;float s2=length((wp.xz-vec2(uShip.x,-9.))*vec2(1.,.4));c=mix(c,hz*.9,uShip.y*.35*smoothstep(9.,2.,s2)*vn2(vec2(q.x*1.5,q.y*.5+uT*6.)));
          c=mix(c,sky(-V),smoothstep(230.,1100.,D));gl_FragColor=vec4(c,1.);}`, { uSun2: { value: V3(-.055, .165, -.98).normalize() }, uSun2C: { value: col('#ff7a4a') } });
      const tm = n => airy(this.as.material(n, { glow: '#49e6ff', power: 4.2, rimK: .05, env: 1.25 }), u, 'sand' + (n[0] === 'c'), { emit: `totalEmissiveRadiance+=uGlow*gm*gm*(.55+.45*sin(uT*1.4+vS*30.)+1.6*pow(fract(vW.y*.05-uT*.25+vS),8.));` });
      for (const [n, N] of [['obel', 34], ['gatew', 5], ['col_head', 4], ['col_hand', 5]]) this.inst[n] = many(w, this.as.geo[n], tm(n), N); for (const n of ['isle0', 'isle1']) this.inst[n] = many(w, this.as.geo.rock0 ? this.as.geo['rock' + n[4]] : this.as.geo[n], airy(rock(w, 'rock' + n[4], { color: '#c98a5e' }), u, 'srock'), 24);
      fall(w, true, [260, 700, 1300][q], '#ffbf86'); this.faU.uK.value = .8; this.mi = mist(this, { n: [12, 26, 42][q], y: [SEA, SEA + 6], s: [12, 34], x: 130, gap: 10, len: 470, a: '#6d3a3c', b: '#f0a064', k: .32 });
      this.dv = Array.from({ length: 3 }, (_, i) => { const m = funnel(this, '#7a4230', '#f4b27a', .75); m.d = { x: (i % 2 ? 1 : -1) * R(60, 120), z: -160 - i * 240, s: R(18, 34), h: R(60, 120) }; return m; });
    },
    restart() { this.dist = 0; },
    stack(x, s = 1.4) { const k = .95 * s; this.props.push({ n: 'obel', x, y: 0, z: -760, s: k, sy: R(1.0, 1.5), rx: 2.1 * k, rz: 2.1 * k, a: R(TAU), lean: R(-.12, .12), hit: 1 }); },
    arch(x = 0, s = 1.45) { this.props.push({ n: 'gatew', x, y: SEA - 1 + 6 * s, z: -760, s, ri: 7.6 * s, ro: 13 * s, a: 0, hit: 1, gate: 1, say: 'Сквозь врата!' }); },
    tick(dt, spd, g) {
      const t = this.t, F = this.fx, p = g.p, I = this.inst, u = this.gu; follow(this, this.gr, u); light(this, u); this.au.uT.value = t; this.mi.u.uT.value = t; this.mi.u.uD.value = this.dist % (470 * 500); const st = this.storm = damp(this.storm || 0, g.bossOn ? 1 : 0, .8, dt); this.mi.u.uK.value = .32 + st * .22; this.faU.uK.value = .8 + st * 1.2; const low = smooth(-3.8, -7.2, p.y) * (p.alive ? 1 : 0); u.uShip.value.set(p.x, low, 0);
      for (const n in I) I[n].count = 0; const near = [], ST = 44, r0 = Math.floor(this.dist / ST), z0 = this.dist - r0 * ST;
      for (let k = -1; k < 17; k++) for (const s of [-1, 1]) {
        const row = r0 + k, h = hash(row * 7.3 + s * 3.1), h2 = hash(row * 3.7 + s * 11.3), h3 = hash(row * 9.1 + s * 2.3), z = z0 - k * ST; if (row % 2 === 0 && h < .82) { const x = s * (31 + h2 * 5), sc = 1.35 + h3 * .7, br = h > .62; I.obel.put(x, SEA - .5, z, sc, sc * (br ? .55 : 1 + h2 * .3), h * 3, h2, 0, br ? s * .35 : (h3 - .5) * .12); if (z > -260) near.push([x, z, 3 * sc]); }
        const e = hash(row * 1.3 + s * 6.1); if (e < .11) { const sc = 3.2 + h2 * 2.4, x = s * (66 + h * 40); I.col_head.put(x, SEA + 1 + sc * .8, z, sc, sc, -s * 1.9 + h, h2, (h3 - .5) * .5, s * (h2 - .3) * .5); } else if (e < .24) { const sc = 3 + h2 * 2.6, x = s * (52 + h * 44); I.col_hand.put(x, SEA + sc * 1.6, z, sc, sc, h * TAU, h3, Math.PI / 2 - .25 + h * .4, (h2 - .5) * .4); } else if (e < .31) { const sc = 1.8 + h * 1.4; I.gatew.put(s * (62 + h2 * 40), SEA - 1 + 5 * sc, z, sc, sc, s * .9, h2, 0, (h3 - .5) * .3); }
        for (let j = 0; j < 2; j++) { const f = hash(row * 4.3 + s * 9.1 + j * 21); if (f < .55) { const sc = 1 + f * 7 + j * 3; I[f < .28 ? 'isle0' : 'isle1'].put(s * (30 + h3 * 12 + j * 48), SEA + sc * .1 + j * 4, z - f * 40, sc, sc * .8, f * 40, f); } }
      }
      props(this, dt, spd, g, o => { I[o.n].put(o.x, o.gate ? o.y : SEA - .8, o.z, o.s, o.s * (o.sy || 1), o.a, .4, 0, o.lean || 0); if (o.gate) { for (const q of [-1, 1]) near.push([o.x + q * 9.6 * o.s, o.z, 3 * o.s]); if (o.z > -400) F.spr(A.set(o.x, o.y + 9.2 * o.s, o.z + 2.5), 5, '#49e6ff', .7); } else near.push([o.x, o.z, 2.6 * o.s]); }); near.sort((a, b) => b[1] - a[1]); u.uP.value.forEach((v, i) => near[i] ? v.set(near[i][0], near[i][1], near[i][2]) : v.set(0, 0, -9e3));
      for (const m of this.dv) { const d = m.d; d.z += spd * .8 * dt; d.x += Math.sin(t * .3 + d.s) * dt * 6; if (d.z > -30) { d.z -= 700; d.x = (Math.random() < .5 ? -1 : 1) * R(48, 130); } m.position.set(d.x, SEA - 2, d.z); m.scale.set(d.s, d.h, d.s); m.u.uT.value = t * 1.6 + d.s; m.u.uK.value = .75 * smooth(-720, -480, d.z) * smooth(-40, -130, d.z); }
      EXT.wind.call(this, dt, spd, -26 - st * 30 + Math.sin(t * .4) * 8, Math.sin(t * .7) * 2, 1); if (Math.random() < dt * 26) F.part(R(-34, 34), SEA + R(1, 5), -R(30, 170), -R(10, 26), R(0, 3), 0, 1.6, .5, 1.6, '#ffb070', .10, 0, 0, spd * .95);
      if (low > .1 && g.state !== 'menu') for (const s of [-1, 1]) if (Math.random() < low * dt * 60) F.puffs(A.set(p.x + s * R(1, 3), SEA + .8, -R(2, 9)), 1, 5, '#e0935c', .28 * low, 2.4, .8, spd * .8); for (const q of [...g.bul, ...g.bolts]) if (q.p.y < SEA) { q.dead = true; if (q.p.z > -160) { F.puffs(q.p, 2, 5, '#d08a58', .35, 2, .6, spd * .7); F.sparks(q.p, 3, 9, '#ffd09a', 3, .06, .4, spd * .7); } } for (const n in I) I[n].done();
    },
    free() { }
  }
};
Object.assign(EXT, EXT3);
