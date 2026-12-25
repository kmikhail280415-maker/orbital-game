// Living environments: an ocean, the inside of a machine world, a sky full of whales, and life on the horizon.
import * as THREE from 'three';
import { V3, col, clamp, lerp, smooth, damp, PREMUL, ADD, NOISE, SKYFN } from './gfx.js';
import { M, rnd } from './fx.js';
import { EXT } from './worlds2.js';
import './worlds3.js';
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), TAU = Math.PI * 2;
const A = V3(), B = V3(), D = new THREE.Object3D(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4();
export const SEA = -13.5;
const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** adds distance haze, tunnel bend, light pulses and swimming to a baked material */
export function worldly(m, u, { bend, haze, pulse, swim, key }) {
  const prev = m.onBeforeCompile; m.onBeforeCompile = s => {
    prev?.(s); Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWz;uniform vec2 uB;uniform float uT,uPh;');
    if (swim) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      {float k=smoothstep(-7.,9.,position.z),w=uT*1.05+uPh;transformed.y+=sin(w-position.z*.21)*k*k*1.9;float f=smoothstep(1.8,6.5,abs(position.x))*(1.-smoothstep(1.,5.,position.z));transformed.y+=(sin(w*.8+.9)*1.5+.35)*f*f*1.6;transformed.z+=f*f*1.1*(.5+.5*cos(w*.8));}`);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      mvPosition=instanceMatrix*mvPosition;
      #endif
      vec4 wP=modelMatrix*mvPosition;${bend ? '{float q=max(0.,-wP.z-95.);wP.xy+=uB*q*q*1e-4;}' : ''}vWz=wP.z;mvPosition=viewMatrix*wP;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWz;uniform vec3 uHz;uniform float uHd,uT,uPz;');
    if (pulse) s.fragmentShader = s.fragmentShader.replace('totalEmissiveRadiance+=uGlow*gm*gm;', 'totalEmissiveRadiance+=uGlow*gm*gm*(.55+2.2*pow(fract((vWz-uPz)*.0052+uT*.33),9.));');
    if (haze) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{float q=length(vViewPosition)/uHd;outgoingLight=mix(outgoingLight,uHz,1.-exp(-q*q));}\n#include <opaque_fragment>');
  }; m.customProgramCacheKey = () => key; return m;
}
export const WU = o => ({ uB: { value: new THREE.Vector2() }, uT: { value: 0 }, uPh: { value: 0 }, uPz: { value: 0 }, uHz: { value: col('#000') }, uHd: { value: 1e6 }, ...o });

// ---- jellyfish: bell + frills + tentacles in one mesh, everything moves in the vertex shader
export function jellyGeo(n = 14, len = 5) {
  const P = [], K = [], I = [], add = (x, y, z, k, s, h) => { P.push(x, y, z); K.push(k, s, h); return P.length / 3 - 1; };
  const U = 18, V = 48; for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { const s = i / U, a = j / V * TAU, t = s * 2.05, r = Math.sin(Math.min(t, 1.75)) * (1 - .10 * Math.max(0, t - 1.4)); add(Math.cos(a) * r, Math.cos(t) * .82, Math.sin(a) * r, 0, s, j / V); if (i && j) { const q = P.length / 3 - 1; I.push(q, q - 1, q - V - 1, q - 1, q - V - 2, q - V - 1); } }
  for (let t = 0; t < n; t++) { const a = t / n * TAU, big = t % 3 === 0, rr = big ? .34 : .86, L = len * (big ? .72 : .75 + .5 * hash(t)), w = big ? .16 : .030, S = 34; for (let i = 0; i <= S; i++) { const s = i / S; for (const e of [-1, 1]) add(Math.cos(a) * rr - Math.sin(a) * e * w, -.25 - s * L, Math.sin(a) * rr + Math.cos(a) * e * w, big ? 2 : 1, s, t / n + e * 1e-4); if (i) { const q = P.length / 3 - 1; I.push(q, q - 1, q - 2, q - 1, q - 3, q - 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('K', new THREE.BufferAttribute(new Float32Array(K), 3)); g.setIndex(I); return g;
}
export function jellyMat(a = '#54ffe0', b = '#b06bff', power = 1) {
  const u = { uT: { value: 0 }, uPh: { value: R(9) }, uA: { value: col(a) }, uC: { value: col(b) }, uFlash: { value: 0 }, uHeat: { value: 0 }, uK: { value: power } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...PREMUL,
    vertexShader: `attribute vec3 K;uniform float uT,uPh;varying vec3 n,v,k;varying float al;void main(){k=K;vec3 p=position;float w=uT*2.3+uPh;float pu=sin(w);
      if(K.x<.5){float s=K.y;float q=1.+pu*.20*s*s;p.xz*=q;p.y+=-pu*.16*(1.-s)+.05*sin(K.z*50.27+w)*smoothstep(.86,1.,s);n=normalize(vec3(p.x,p.y*1.35+.05,p.z));}
      else{float s=K.y;float a=K.z*6.2832;vec2 o=vec2(sin(w*.7-s*7.+a*2.),cos(w*.6-s*6.+a*3.))*s*(K.x>1.5?.38:.75);p.xz*=(1.+pu*.18*(1.-s))*(K.x>1.5?1.:1.+.3*sin(s*3.));p.xz+=o;p.y+=pu*.18+(K.x>1.5?sin(s*46.-w*2.+a)*.05:0.);n=normalize(vec3(cos(a),.1,sin(a)));}
      vec4 q=modelMatrix*vec4(p,1.);n=normalize(mat3(modelMatrix)*n);v=normalize(cameraPosition-q.xyz);al=1.;gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: `varying vec3 n,v,k;uniform float uT,uFlash,uHeat,uK,uPh;uniform vec3 uA,uC;void main(){float f=1.-abs(dot(normalize(n),v));vec3 c;float a;float w=uT*2.3+uPh;
      if(k.x<.5){float s=k.y;float st=pow(.5+.5*cos(k.z*6.2832*16.),14.)*smoothstep(.12,.5,s);float ring=exp(-pow(abs((s-.93)*22.),2.));float sp=smoothstep(.82,1.,sin(k.z*201.)*sin(s*34.))*smoothstep(.2,.4,s);
        c=mix(uC,uA,s)*(.10+f*f*1.7)+uA*st*.42+uA*ring*1.3+vec3(1.,.95,.85)*sp*.9;float core=exp(-s*s*16.);c+=mix(uA,vec3(1),.5)*core*(1.2+.8*sin(w));float wv=pow(fract(s*.9-uT*.35),10.);c+=uC*wv*1.5;a=.16+f*.42+core*.3;}
      else if(k.x<1.5){float s=k.y;float b=pow(.5+.5*sin(s*60.-w*3.+k.z*40.),6.);c=mix(uA,uC,s)*(.55+b*2.4)*(1.-s*s);a=.12*(1.-s);}
      else{float s=k.y;c=mix(uC,uA,.35+.4*sin(s*30.+w))*(.35+f*.7)*(1.-s);a=.22*(1.-s);}
      c=c*uK+(vec3(1)*uFlash+vec3(1.,.3,.1)*uHeat*.35)*(.3+f);gl_FragColor=vec4(c,a);}`
  }); m.userData.u = u; return m;
}

export class World {
  constructor(gfx, fx, as, snd) {
    Object.assign(this, { gfx, fx, as, snd }); this.k = null; this.dist = 0; this.t = 0; this.obs = []; this.props = []; this.whs = []; this.jel = []; this.lifeT = 2; this.met = []; this.bat = []; this.farO = [];
    this.root = new THREE.Group(); gfx.scene.add(this.root); this.bend = new THREE.Vector2(); this.bt = new THREE.Vector2(); this.jg = jellyGeo(14, 5);
  }
  clear() { EXT[this.k]?.free.call(this); this.fl = this.fa = null; this.gfx.mirY = null; this.gfx.noMirror = []; for (const o of this.farO) { this.gfx.far.remove(o); o.geometry.dispose(); o.material.dispose(); } this.farO.length = 0; for (const o of [...this.root.children]) { this.root.remove(o); if (o.userData.own) o.geometry.dispose(); o.material.dispose?.(); o.dispose?.(); } this.obs.length = this.props.length = this.whs.length = this.jel.length = this.met.length = this.bat.length = 0; this.sea = this.inst = null; this.pul && (this.gfx.far.remove(this.pul), this.pul.material.dispose(), this.pul.geometry.dispose(), this.pul = null); this.bend.set(0, 0); this.bt.set(0, 0); }
  set(S) { this.clear(); this.S = S; this.k = S.world || null; this.dist = 0; if (this.k === 'sea') this._sea(S); if (this.k === 'forge') this._forge(S); if (this.k === 'whales') this._whales(S); EXT[this.k]?.build.call(this, S); }
  /** called when a run starts, so the set pieces line up with the script */
  restart() { this.obs.length = 0; if (this.k === 'forge') this.dist = 0; EXT[this.k]?.restart.call(this); this.props = this.props.filter(p => p.deco); }

  // ---- ocean ---------------------------------------------------------------
  _sea(S) {
    const g = new THREE.BufferGeometry(), P = [], I = [], NR = 130, NA = 144; for (let i = 0; i <= NR; i++) { const r = 1.5 * Math.pow(5200, i / NR); for (let j = 0; j <= NA; j++) { const a = j / NA * TAU; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i && j) { const q = P.length / 3 - 1; I.push(q, q - NA - 1, q - 1, q - 1, q - NA - 1, q - NA - 2); } } }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
    this.su = { tSky: this.gfx.skyU.tSky, uGain: this.gfx.skyU.uGain, uT: { value: 0 }, uD: { value: 0 }, uC: { value: V3() }, uSun: { value: this.gfx.sunDir }, uSunC: { value: this.gfx.sunCol }, uP: { value: Array.from({ length: 8 }, () => V3(0, 0, -9e3)) }, uShip: { value: V3() }, uL: { value: col('#000') }, uLp: { value: V3() }, ...this.gfx.mirU };
    const m = this.sea = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.su, defines: { OCT: [10, 17, 24][this.gfx.q] }, side: THREE.DoubleSide,
      vertexShader: `uniform vec3 uC;uniform float uT,uD;varying vec3 wp;varying vec2 q;void main(){vec3 p=position;p.x+=uC.x;p.z+=uC.z;q=vec2(p.x,p.z-uD);float d=length(position.xz);float k=smoothstep(900.,60.,d);
        p.y=${SEA.toFixed(1)}+(sin(q.x*.055+uT*.7)*.45+sin(q.y*.048-uT*.9+q.x*.02)*.55+sin(q.y*.11+q.x*.09+uT*1.3)*.22)*k-d*d*2.2e-6;wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: NOISE + SKYFN + `varying vec3 wp;varying vec2 q;uniform sampler2D tMir;uniform mat4 uMir;uniform float uMk;uniform vec3 uSun,uSunC,uP[8],uShip,uL,uLp;uniform float uT,uD;
      void main(){vec3 V=cameraPosition-wp;float D=length(V);V/=D;vec2 p=q;float fp=max(length(dFdx(p)),length(dFdy(p)));
        vec2 g=vec2(cos(p.x*.055+uT*.7)*.025+cos(p.y*.048-uT*.9+p.x*.02)*.011,cos(p.y*.048-uT*.9+p.x*.02)*.026)*smoothstep(900.,60.,D);
        float a=.7,f=.16,w=1.,ts=1.1,h=0.,sw=0.,var=.0012;for(int i=0;i<OCT;i++){vec2 d=vec2(sin(a),cos(a));float x=dot(d,p)*f+uT*ts+float(i)*1.7;float e=exp(sin(x)-1.),dx=e*cos(x);float k=smoothstep(2.4,.5,f*fp);
          float am=w*.50;g+=d*dx*am*.40*k;var+=am*am*.014*(1.-k);h+=e*w;sw+=w;p-=d*dx*w*.55/f*.55;a+=2.39996;f*=1.23;w*=.84;ts*=1.09;}h/=sw;
        vec3 N=normalize(vec3(-g.x,1.,-g.y));float nv=max(dot(N,V),.0);float F=.02+.98*pow(max(1.-max(dot(normalize(vec3(-g.x*.6,1.,-g.y*.6)),V),0.),1e-5),5.)/(1.+var*9.);
        vec3 Rf=reflect(-V,N);Rf.y=abs(Rf.y)+sqrt(var)*.55+.015;vec3 rc=sky(normalize(Rf));if(uMk>.5){vec4 mq=uMir*vec4(wp.x,${SEA.toFixed(1)},wp.z,1.);vec2 mu=mq.xy/mq.w+N.xz*vec2(.55,1.1)*16./(16.+D);vec4 ms=texture2DLodEXT(tMir,clamp(mu,.003,.997),1.6)*.5+texture2DLodEXT(tMir,clamp(mu+vec2(0.,.012),.003,.997),3.)*.5;ms*=smoothstep(1100.,500.,D);rc=rc*(1.-clamp(ms.a,0.,1.))+ms.rgb;}
        float sss=pow(max(0.,dot(V,-normalize(vec3(uSun.x,-.12,uSun.z)))),3.)*smoothstep(.30,.75,h);
        vec3 body=vec3(.004,.030,.042)+vec3(.015,.10,.11)*h*h+uSunC*vec3(.10,.17,.11)*sss*1.1;
        vec3 c=mix(body,rc,clamp(F,0.,1.));
        vec3 H=normalize(uSun+V);vec2 s=H.xz/max(H.y,.05)+g;float vv=var+.0022;c+=uSunC*exp(-dot(s,s)/(2.*vv))/vv*.0030*(.25+F*6.);
        float n1=vn2(q*.55+uT*.05),n2=vn2(q*2.3),n3=vn2(q*7.);float fo=smoothstep(.68,.92,h+n1*.20-.07)*smoothstep(.25,.75,n2*.6+n3*.5)*smoothstep(420.,40.,D);
        for(int i=0;i<8;i++){vec3 o=uP[i];if(o.z<-2e3)continue;float r=length(wp.xz-o.xy)-abs(o.z);float wv=sin(r*1.5-uT*2.6+n1*4.)*.5+.5;fo+=smoothstep(4.5,0.,r+n1*2.)*(.35+.65*wv*n2*1.5)+smoothstep(13.,2.,r)*smoothstep(.72,.95,wv)*n2*.55;}
        float sd=length((wp.xz-vec2(uShip.x,-9.))*vec2(1.,.55));float low=uShip.y;fo+=low*(smoothstep(.55,.95,sin(sd*2.2-uT*16.)*.5+.5)*smoothstep(11.,3.,sd)*n2*.9);
        vec3 fc=(uSunC*(.34+.5*max(uSun.y,0.))+sky(vec3(0.,1.,0.))*1.1);c=mix(c,fc,clamp(fo,0.,1.)*.72);
        vec3 l=uLp-wp;c+=uL*exp(-dot(l,l)*.0012)*(.25+n2*.6);
        vec3 hz=sky(normalize(vec3(-V.x,.014,-V.z)));c=mix(c,hz,1.-exp(-pow(max(D/2100.,1e-5),1.35)));gl_FragColor=vec4(c,1.);}`
    })); m.frustumCulled = false; m.userData.own = 1; this.root.add(m); this.gfx.mirY = SEA; this.gfx.noMirror = [m];
    const hz = this.gfx.skyU.uGain.value; void hz; this.pu = WU({ uHz: { value: col(S.haze) }, uHd: { value: 900 } });
    this.inst = {}; for (const [n, N] of [['spire', 64], ['arch', 6]]) { const t = this.as.tex, q = new THREE.MeshStandardMaterial({ map: t[n + '_c'], normalMap: t[n + '_n'], roughness: .85, metalness: 0, envMapIntensity: .75 }); q.normalScale.set(1.2, 1.2); worldly(q, this.pu, { haze: 1, key: 'prop' }); const im = new THREE.InstancedMesh(this.as.geo[n], q, N); im.frustumCulled = false; im.count = 0; this.root.add(im); this.inst[n] = im; }
    for (let i = 0; i < 34; i++) this.stackDeco(-R(60, 1250));
  }
  stackDeco(z) { const s = Math.random() < .5 ? -1 : 1, far = Math.random(); this.props.push({ n: 'spire', deco: 1, x: s * (36 + Math.pow(far, 1.6) * 380), z, s: R(1.1, 2.3) * (1 + far * 2.2), sy: R(.8, 1.7), a: R(TAU) }); }
  stack(x, s = 1.4, z = -780) { if (EXT[this.k]?.stack) return EXT[this.k].stack.call(this, x, s); const ice = this.k === 'ice'; if (ice) { z = -700; s *= .92; } this.props.push({ n: ice ? 'spike' : 'spire', lean: ice ? R(-.16, .16) : 0, x, z, s, sy: R(1.0, 1.4), a: R(TAU), hit: 1 }); }
  arch(x = 0, s, z = -780) { if (EXT[this.k]?.arch) return EXT[this.k].arch.call(this, x, s); s ??= 1.75; this.props.push({ n: 'arch', x, z, s, sy: 1, a: 0, hit: 1, gate: 1 }); }
  splash(p, k = 1, c = '#ffd9c4') { if (this.k === 'city') { c = '#8fc0ff'; this.land.length < 8 && k > .8 && this.land.push({ x: p.x, z: p.z, t: 0 }); } const f = this.fx, y = SEA; for (let i = 0; i < 10 * k; i++) { const a = R(TAU), s = R(1, 5) * k; f.part(p.x + Math.cos(a) * k, y, p.z + Math.sin(a) * k, Math.cos(a) * s, R(8, 26) * Math.sqrt(k), Math.sin(a) * s, R(.5, 1.1), .3 * k, 1.3 * k, c, .32, 2.2, 0, 20); } for (let i = 0; i < 14 * k; i++) { const a = R(TAU); f.part(p.x, y, p.z, Math.cos(a) * R(3, 12) * k, R(8, 30) * Math.sqrt(k), Math.sin(a) * R(3, 12) * k, R(.4, 1), .10, .03, c === '#ffd9c4' ? '#fff0e2' : '#d8ecff', 1.4, 1.2, 1, 20); } }

  // ---- inside the forge -----------------------------------------------------
  _forge(S) {
    const u = this.fu = WU({ uB: { value: this.bend }, uHz: { value: col(S.haze) }, uHd: { value: 300 } }); this.inst = {};
    for (const [n, N, pw] of [['slab0', 112, 7], ['slab1', 112, 7], ['slab2', 112, 7], ['rib', 9, 9], ['girder', 30, 11]]) { const m = worldly(this.as.material(n, { glow: n === 'girder' ? '#ff4a26' : S.accent, power: pw, rim: S.rim, rimK: .12, env: 1.0 }), u, { bend: 1, haze: 1, pulse: n !== 'girder', key: 'tunnel' + (n === 'girder') }); const im = new THREE.InstancedMesh(this.as.geo[n], m, N); im.frustumCulled = false; im.count = 0; this.root.add(im); this.inst[n] = im; }
  }
  girder(o = {}) { const n = o.n || 1; for (let i = 0; i < n; i++) this.obs.push({ z: -430 - i * (o.gap || 34), a: o.a ?? R(TAU), w: o.w ?? 0, off: o.off ?? 0, ...(o.step ? { a: (o.a || 0) + i * o.step } : {}) }); }

  // ---- whales ----------------------------------------------------------------
  _whales(S) {
    for (let i = 0; i < 4; i++) this.addWhale(-R(60, 620), i); for (let i = 0; i < 7; i++) this.addJelly(-R(40, 520));
    const m = this.pul = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uA: { value: col('#9fe8ff') }, uC: { value: col('#8f7bff') } }, depthTest: false, depthWrite: false, ...ADD, vertexShader: `varying vec2 p;void main(){p=position.xy;vec4 c=modelViewMatrix*vec4(0,0,0,1);c.xy+=position.xy*3400.;gl_Position=projectionMatrix*c;}`,
      fragmentShader: NOISE + `varying vec2 p;uniform float uT;uniform vec3 uA,uC;void main(){float t=uT*1.5;vec3 d=normalize(vec3(cos(t)*.9,.55+.22*sin(t),sin(t)*.9));vec2 e=normalize(d.xy);float L=length(d.xy);float al=dot(p,e)/max(L,.05),pe=abs(p.x*e.y-p.y*e.x);float r=length(p);
        float w=.012+abs(al)*.075;float b=exp(-pe*pe/(w*w))*exp(-abs(al)*1.9)*(.7+.5*vn2(vec2(al*9.-uT*3.*sign(al),pe*30.)));vec3 c=mix(uA,uC,clamp(abs(al)*1.2,0.,1.))*b*.75;float fl=pow(max(0.,d.z),24.);
        c+=uA*(.0022/(r*r+.0004))*(.35+fl*2.5)*smoothstep(1.,.1,r);float a=atan(p.y,p.x);for(int i=0;i<3;i++){float R=.16+float(i)*.12;c+=uC*exp(-pow(abs((r-R-.01*sin(a*3.+uT))*60.),2.))*.05;}gl_FragColor=vec4(c*smoothstep(1.,.6,r),0.);}`
    })); m.frustumCulled = false; m.renderOrder = -70; m.position.copy(this.gfx.sunDir).multiplyScalar(3400); this.gfx.far.add(m);
  }
  addWhale(z, i = 0, o = {}) {
    const u = WU({ uPh: { value: R(9) }, uHz: { value: col(this.S.haze) }, uHd: { value: 560 } }), m = new THREE.Mesh(this.as.geo.whale, worldly(this.as.material('whale', { glow: '#6fffe6', power: 5, rim: '#48e8d0', rimK: .42, env: .8 }), u, { haze: 1, swim: 1, pulse: 1, key: 'whale' })); m.frustumCulled = false; this.root.add(m);
    const s = Math.random() < .5 ? -1 : 1; this.whs.push({ m, u, x: s * R(30, 105), y: R(-34, 34), z, s: R(2.2, 5.6), v: R(.34, .62), yaw: R(-.35, .35), wx: 0, ...o });
  }
  hero(side = -1) { const w = this.whs.reduce((a, b) => a.z < b.z ? a : b); Object.assign(w, { x: side * 46, y: 17, z: -330, s: 5, v: .56, yaw: side * .28, wx: -side * 9, hero: 1 }); this.snd.play('whale', { v: 1, r: .8 }); }
  addJelly(z) { const m = new THREE.Mesh(this.jg, jellyMat('#54ffe0', '#9d6bff', .55)); m.frustumCulled = false; m.renderOrder = 4; this.root.add(m); const a = R(TAU), r = R(24, 80); this.jel.push({ m, x: Math.cos(a) * r * 1.4, y: Math.sin(a) * r, z, s: R(1.6, 7), rx: R(-.5, .5), rz: R(-.5, .5) }); }

  // ---- update ------------------------------------------------------------------
  update(dt, spd, g) {
    const t = this.t += dt, S = this.S; if (!S) return; this.dist += spd * dt; const on = g.state === 'play', p = g.p, F = this.fx, hide = this.gfx.fx.warp > .45; this.root.visible = !hide;
    if (this.k === 'sea') {
      const u = this.su; u.uT.value = t; u.uD.value = this.dist % 40960; u.uC.value.copy(this.gfx.cam.position); const low = smooth(-3.6, -7.2, p.y) * (p.alive ? 1 : 0); u.uShip.value.set(p.x, low, 0); u.uL.value.copy(this.gfx.pts[1].color).multiplyScalar(Math.min(3, this.gfx.pts[1].intensity * .012)); u.uLp.value.copy(this.gfx.pts[1].position);
      if (low > .1 && g.state !== 'menu') for (const s of [-1, 1]) if (Math.random() < low * dt * 70) F.part(p.x + s * R(1, 3.4), SEA + .3, -R(2, 9), s * R(2, 8), R(5, 12) * low, 0, R(.4, .8), .22, .9, '#ffe0cc', .30, 1.5, 0, spd * .8);
      this.pu.uT.value = t; const C = { spire: 0, arch: 0 }, near = []; for (const o of this.props) {
        const z0 = o.z; o.z += spd * dt; if (C[o.n] < this.inst[o.n].instanceMatrix.count) { D.position.set(o.x, SEA - .6, o.z); D.rotation.set(0, o.a, 0); D.scale.set(o.s, o.s * (o.sy || 1), o.s); D.updateMatrix(); this.inst[o.n].setMatrixAt(C[o.n]++, D.matrix); } if (o.z > -420 && o.z < 30) { if (o.gate) for (const q of [-1, 1]) near.push([o.x + q * 9.5 * o.s, o.z, 3.4 * o.s]); else near.push([o.x, o.z, 3.7 * o.s]); }
        if (o.hit && on && p.alive) this._bump(o, z0, g);
      }
      for (const n in C) { const m = this.inst[n]; m.count = C[n]; m.instanceMatrix.needsUpdate = true; } near.sort((a, b) => b[1] - a[1]); u.uP.value.forEach((v, i) => near[i] ? v.set(near[i][0], near[i][1], near[i][2]) : v.set(0, 0, -9e3)); this.props = this.props.filter(o => o.z < 60); let n = 0; for (const o of this.props) n += o.deco || 0; if (n < 34) this.stackDeco(-R(1150, 1350));
      for (const q of g.bul) if (q.p.y < SEA) { q.dead = true; if (q.p.z > -120) this.splash(q.p, .4); } for (const q of g.bolts) if (q.p.y < SEA) { q.dead = true; this.splash(q.p, .35); }
    }
    if (this.k === 'forge') {
      const u = this.fu; u.uT.value = t; u.uPz.value = this.dist % (1 / .0052); if (!this.bT || (this.bT -= dt) < 0) { this.bT = R(3, 6); const a = R(TAU), k = R(1.5, 7); this.bt.set(Math.cos(a) * k, Math.sin(a) * k * .7); } this.bend.x = damp(this.bend.x, this.bt.x, .55, dt); this.bend.y = damp(this.bend.y, this.bt.y, .55, dt);
      const C = { slab0: 0, slab1: 0, slab2: 0, rib: 0, girder: 0 }, r0 = Math.floor(this.dist / 40), z0 = this.dist - r0 * 40, lead = g.state === 'menu' ? 0 : 9;
      for (let k = -1; k < 13; k++) {
        const row = r0 + k; if (row < lead) continue; const z = z0 - k * 40, sec = Math.floor(row / 8), ty = hash(sec * 3.7), open = g.bossOn ? 0 : ty < .26 ? 1 : ty < .36 ? 2 : 0;
        for (let i = 0; i < 8; i++) { if (open === 1 && i > 2 && i < 6) continue; if (open === 2 && i % 2 === 0 && i) continue; const h = hash(row * 13.1 + i * 7.7), n = 'slab' + (k > 6 || h < .5 ? 0 : h < .76 ? 1 : 2), a = i * Math.PI / 4; M1.makeRotationZ(a); M2.makeTranslation(0, -26 - (h > .9 ? 3 : 0), z); M1.multiply(M2); if (hash(row + i) > .5) M1.multiply(M2.makeRotationY(Math.PI)); const m = this.inst[n]; if (C[n] < m.instanceMatrix.count) m.setMatrixAt(C[n]++, M1); }
        if (row % 2 === 0 || row === lead) { const m = this.inst.rib; M1.makeTranslation(0, 0, z + 20); if (row === lead) M1.scale(A.set(1.14, 1.14, 2.4)); if (C.rib < 9) m.setMatrixAt(C.rib++, M1); }
      }
      for (const o of this.obs) {
        const zp = o.z; o.z += spd * dt; o.a += o.w * dt; if (C.girder < 30) { D.position.set(-Math.sin(o.a) * o.off, Math.cos(o.a) * o.off, o.z); D.rotation.set(0, 0, o.a); D.scale.setScalar(1); D.updateMatrix(); this.inst.girder.setMatrixAt(C.girder++, D.matrix); }
        this.bar(o, zp, g, 2.1);
      }
      this.obs = this.obs.filter(o => o.z < 30); for (const n in C) { const m = this.inst[n]; m.count = C[n]; m.instanceMatrix.needsUpdate = true; }
      if (this.dist > 380 && Math.random() < dt * 26) { const a = R(TAU); F.part(Math.cos(a) * 24, Math.sin(a) * 24, -R(60, 200), R(-6, 6), R(-14, 4), 0, R(.5, 1.2), .12, .04, '#ffb057', 4, .5, 1, spd * .9); }
    }
    if (this.k === 'whales') {
      this.pul.material.uniforms.uT.value = t; for (const w of this.whs) { w.z += spd * w.v * dt; w.x += w.wx * dt; w.u.uT.value = t; w.u.uPz.value = 0; w.m.position.set(w.x, w.y + Math.sin(t * .4 + w.u.uPh.value) * 2, w.z); w.m.rotation.set(Math.sin(t * .3 + w.u.uPh.value) * .10, w.yaw + (w.hero ? Math.PI * 0 : 0), Math.sin(t * .23 + w.u.uPh.value) * .16); w.m.scale.setScalar(w.s); if (w.z > 30 + w.s * 12) { const s = Math.random() < .5 ? -1 : 1; Object.assign(w, { x: s * R(30, 105), y: R(-34, 34), z: -R(560, 760), s: R(2.2, 5.6), v: R(.3, .55), yaw: R(-.35, .35), wx: 0, hero: 0 }); } if (Math.random() < dt * 1.6 && w.z > -260) F.part(w.x + R(-3, 3) * w.s, w.y - w.s, w.z + R(-6, 9) * w.s, R(-1, 1), R(-1, 1), 0, 2.5, .25, .05, '#7dffe6', 1.6, 0, 0, spd * .5); }
      for (const j of this.jel) { j.z += spd * .75 * dt; j.y += Math.sin(t * 1.1 + j.s) * dt * 1.4; j.m.material.userData.u.uT.value = t; j.m.position.set(j.x, j.y, j.z); j.m.rotation.set(j.rx, 0, j.rz + Math.sin(t * .5 + j.s) * .2); j.m.scale.setScalar(j.s); if (j.z > 20) { const a = R(TAU), r = R(24, 80); Object.assign(j, { x: Math.cos(a) * r * 1.4, y: Math.sin(a) * r, z: -R(430, 560), s: R(1.6, 7) }); } }
      for (let i = 0; i < 2; i++) if (Math.random() < dt * 34) F.part(R(-46, 46), R(-28, 28), -R(60, 190), R(-1, 1), R(-1, 1), 0, 2.4, .10, .05, Math.random() < .5 ? '#6fffe0' : '#c99bff', 2.4, 0, 0, spd * .92); this.sT = (this.sT ?? 6) - dt; if (this.sT < 0) { this.sT = R(9, 16); this.snd.play('whale', { v: .45, r: R(.75, 1.15), p: R(-.8, .8) }); }
    }
    EXT[this.k]?.tick.call(this, dt, spd, g); this.life(dt, spd, g);
  }
  lose() { if (this.k === 'armada') EXT.armada.lose.call(this); }
  /** long beams and bridges */
  bar(o, zp, g, half) { const p = g.p; if (g.state !== 'play' || !p.alive || zp >= 1.5 || o.z <= -1.5 || o.done) return; const d = Math.abs(-Math.sin(o.a) * p.x + Math.cos(o.a) * p.y - o.off); if (d < half) { o.done = 1; if (p.inv <= 0) { g.hurt(20, A.set(p.x, p.y, -1)); this.fx.sparks(g.pos, 24, 24, '#ffb060', 5); } } else if (d < half + 1.9 && o.z > 0) { o.done = 1; g.near(); } }
  _bump(o, z0, g) {
    const p = g.p, near = 3.6 * o.s; if (o.z < -near || z0 > near) return; if (!o.gate) { const h = clamp((p.y - SEA) / (15 * o.s * o.sy)), r = 3.4 * o.s * Math.pow(1 - h, .55) + .9, dz = o.z / 1, d = Math.hypot(p.x - o.x, dz); if (d < r && h < 1) { if (!o.done && p.inv <= 0) { o.done = 1; g.hurt(26, A.set(o.x, p.y, 0)); g.p.tx += (p.x > o.x ? 1 : -1) * 6; this.fx.sparks(g.pos, 22, 22, '#ffc090', 4); this.fx.puffs(g.pos, 6, 9, '#a07860', .4, 2.4, .8, 40); } } else if (!o.nr && o.z > 0 && d < r + 2.4) { o.nr = 1; g.near(); } return; }
    if (z0 < 0 && o.z >= 0) { const dx = Math.abs(p.x - o.x), dy = p.y - SEA, rr = Math.hypot(dx, dy); if (rr < 7.3 * o.s) { g.boostT = 1.2; g.addScore(300); g.up(3); this.snd.play('ring'); g.ui.toast('Сквозь арку!'); g.stat('arch'); } else if (rr < 12 * o.s && p.inv <= 0) { g.hurt(26, A.set(p.x, p.y, 0)); this.fx.sparks(g.pos, 22, 22, '#ffc090', 4); } }
  }
  /** meteors, a far away battle, passing comets */
  life(dt, spd, g) {
    const L = this.S.life; if (!L) return; const F = this.fx; this.lifeT -= dt; if (this.lifeT < 0) { this.lifeT = R(1.4, 4.2); const k = L[Math.random() * L.length | 0]; if (k === 'meteor') { const a = R(-1, 1); this.met.push({ p: V3(R(-700, 700), R(180, 520), -R(700, 1100)), v: V3(a * 460, -R(120, 300), R(-60, 60)), t: 0, d: R(.7, 1.5), c: this.S.accent }); } if (k === 'fleet' && this.bat.length < 3) this.bat.push({ p: V3((Math.random() < .5 ? -1 : 1) * R(170, 520), R(40, 300), -R(620, 1050)), t: 0, d: R(6, 11), s: [], w: R(40, 90) }); }
    for (const m of this.met) { m.t += dt; m.p.addScaledVector(m.v, dt); const k = Math.sin(Math.PI * clamp(m.t / m.d)); A.copy(m.v).normalize().multiplyScalar(-150).add(m.p); F.beam(m.p, A, 2.6, m.c, k * 1.5, M.TRAIL, 1.6); F.spr(m.p, 10, '#fff4e0', k * 1.8, M.GLOW); } this.met = this.met.filter(m => m.t < m.d);
    for (const b of this.bat) { b.t += dt; const e = Math.min(1, b.t, b.d - b.t); b.p.z += spd * dt * .05; if (Math.random() < dt * 9) { const s = Math.random() < .5 ? -1 : 1; b.s.push({ a: V3(-s * b.w + R(-14, 14), R(-20, 20), R(-10, 10)).add(b.p), b: V3(s * b.w + R(-14, 14), R(-20, 20), R(-10, 10)).add(b.p), t: 0, c: s > 0 ? '#ff5a4a' : '#7fd8ff' }); } if (Math.random() < dt * 1.4) b.s.push({ x: V3(R(-1, 1) * b.w * 1.3, R(-24, 24), 0).add(b.p), t: 0, r: R(14, 38) }); for (const s of b.s) { s.t += dt * (s.x ? 1.4 : 2.6); const k = 1 - s.t; if (k <= 0) continue; if (s.x) F.spr(s.x, s.r * (.5 + s.t), '#ffc98a', k * k * 3 * e, M.STAR); else { A.lerpVectors(s.a, s.b, s.t); B.lerpVectors(s.a, s.b, Math.min(1, s.t + .16)); F.beam(A, B, .9, s.c, 2 * e, M.BOLT); } } b.s = b.s.filter(s => s.t < 1); } this.bat = this.bat.filter(b => b.t < b.d);
  }
}
