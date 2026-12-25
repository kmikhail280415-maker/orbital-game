// Effects: immediate-mode beams/orbs/flames, GPU particles, simulated explosions, clouds, debris, rocks, gems.
import * as THREE from 'three';
import { V3, col, PREMUL, ADD, NOISE, clamp } from './gfx.js';
const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const DYN = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
export const M = { BOLT: 0, FLAME: 1, ORB: 2, RING: 3, BEAM: 4, GLOW: 5, BRACKET: 6, TRAIL: 7, STAR: 8, ARC: 9 };
const C = new THREE.Color(), D = new THREE.Object3D(), T1 = V3(), T2 = V3();

export class Fx {
  constructor(gfx, assets, q) {
    this.g = gfx; this.a = assets; this.q = q; this.t = 0; this.speed = 0; const s = gfx.scene;
    // --- immediate beams
    const N = this.bN = 2000, g = QUAD(); this.bA = DYN(N, 3); this.bB = DYN(N, 3); this.bC = DYN(N, 4); this.bW = DYN(N, 3);
    g.setAttribute('A', this.bA); g.setAttribute('B', this.bB); g.setAttribute('C', this.bC); g.setAttribute('W', this.bW);
    this.bm = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } }, depthWrite: false, transparent: true, ...PREMUL,
      vertexShader: `attribute vec3 A,B,W;attribute vec4 C;varying vec2 u;varying vec4 c;varying float s,asp;void main(){c=C;s=W.z;vec4 a=viewMatrix*vec4(A,1.);u=position.xy;asp=1.;
        if(C.w==2.||C.w==3.||C.w==5.||C.w==6.||C.w==8.){float r=C.w==6.?W.y:0.;vec2 p=position.xy;a.xy+=mat2(cos(r),sin(r),-sin(r),cos(r))*p*W.x;gl_Position=projectionMatrix*a;}
        else{vec4 b=viewMatrix*vec4(B,1.);vec3 d=b.xyz-a.xyz;float l=length(d)+1e-4;d/=l;vec3 m=mix(a.xyz,b.xyz,position.y*.5+.5);vec3 x=cross(d,normalize(-m));float xl=length(x);x=xl>1e-3?x/xl:vec3(1,0,0);
          float cap=C.w==0.?W.x:0.;m+=x*position.x*W.x+d*position.y*cap;asp=l/W.x;gl_Position=projectionMatrix*vec4(m,1.);}}`,
      fragmentShader: NOISE + `varying vec2 u;varying vec4 c;varying float s,asp;uniform float uT;void main(){vec3 o=vec3(0);float al=0.;float m=c.w;float r=length(u);float v=u.y*.5+.5;
        if(m<.5){float y=max(0.,abs(u.y)*(1.+asp*.5)-asp*.5);float d=length(vec2(u.x,y));float g=exp(-d*d*7.);o=c.rgb*g*1.6+vec3(1)*exp(-d*d*42.)*4.*clamp(max(c.r,max(c.g,c.b))*.4,0.,1.5);o*=smoothstep(1.,.7,d);}
        else if(m<1.5){float w=mix(1.,.10,pow(max(v,1e-5),.7));float n=vn2(vec2(u.x*2.+s*9.,v*5.-uT*22.));float x=abs(u.x)/w;float k=exp(-x*x*3.2)*pow(max(1.-v,1e-5),1.35);k*=.72+.5*n;float mach=.70+.9*pow(.5+.5*cos(v*40.-1.),5.)*exp(-v*2.6)*smoothstep(1.,.2,x);
          o=c.rgb*k*2.4*mach+mix(vec3(1),c.rgb,.25)*exp(-x*x*(15.+9.*sin(v*40.-1.)))*pow(max(1.-v,1e-5),3.4)*4.2+c.rgb*exp(-abs(u.x)*4.5)*pow(max(1.-v,1e-5),2.2)*.28;o*=smoothstep(1.,.75,abs(u.x));}
        else if(m<2.5){float p=.92+.08*sin(uT*30.+s*40.);float d=r/p;o=vec3(1.,.96,.92)*smoothstep(.34,.20,d)*3.6+c.rgb*(smoothstep(.52,.36,d)*2.6+exp(-d*d*6.)*.9);o*=smoothstep(1.,.7,r);al=smoothstep(.62,.40,d)*.85;}
        else if(m<3.5){float w=.05+.10*s;o=c.rgb*(smoothstep(w,0.,abs(r-.86))*1.6+exp(-pow(abs((r-.86)*9.),2.))*.35);}
        else if(m<4.5){float n=fbm2(vec2(u.x*2.,v*asp*.12-uT*14.));float x=abs(u.x)*(1.+.35*n);o=c.rgb*(exp(-x*x*9.)*1.6+exp(-x*7.)*.4+n*exp(-x*x*5.)*1.2)+vec3(1)*exp(-x*x*70.)*4.;o*=smoothstep(1.,.8,abs(u.x))*smoothstep(0.,.02,v)*smoothstep(1.,.955,v);}
        else if(m<5.5){float k=max(0.,1.-r);o=c.rgb*k*k*k;}
        else if(m<6.5){vec2 q=abs(u);float e=max(q.x,q.y);float b=smoothstep(.05,.02,abs(e-.86))*step(.48,min(q.x,q.y));o=c.rgb*b*1.4;}
        else if(m>8.5){float L=v*asp*.5;float e=smoothstep(0.,.06,v)*smoothstep(1.,.94,v);float x=u.x+((vn2(vec2(L*.9+s*31.,floor(uT*24.)*3.1))-.5)*1.1+(vn2(vec2(L*3.1-s*17.,floor(uT*24.)*7.7))-.5)*.45)*e;float x2=u.x+((vn2(vec2(L*.7+s*57.,floor(uT*19.)*5.3))-.5)*1.7)*e;o=c.rgb*(.030/(abs(x)+.012)+.010/(abs(x2)+.02))*.75+vec3(1)*exp(-x*x*900.)*3.;o*=smoothstep(1.,.6,abs(u.x))*(.7+.6*h11(floor(uT*40.)+s));}
        else if(m<7.5){float x=u.x;o=c.rgb*exp(-x*x*5.)*pow(max(1.-v,1e-5),s);o*=smoothstep(1.,.7,abs(x));}
        else{float k=max(0.,1.-r);o=c.rgb*(k*k*k*.7+k*k*(.03/(abs(u.x)*2.4+.03)+.03/(abs(u.y)*2.4+.03))*1.2);}
        gl_FragColor=vec4(o,al);}`
    })); this.bm.frustumCulled = false; this.bm.renderOrder = 20; this.n = 0; s.add(this.bm);
    // --- particles
    const PN = this.pN = [1400, 3200, 5200][q], pg = QUAD(); this.pP = DYN(PN, 4); this.pV = DYN(PN, 4); this.pC = DYN(PN, 4); this.pS = DYN(PN, 4); this.pP.array.fill(-1e3); this.pi = 0; this.pd0 = PN; this.pd1 = 0;
    pg.setAttribute('P', this.pP); pg.setAttribute('V', this.pV); pg.setAttribute('C', this.pC); pg.setAttribute('S', this.pS);
    this.pm = new THREE.Mesh(pg, new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } }, depthWrite: false, transparent: true, ...ADD,
      vertexShader: `attribute vec4 P,V,C,S;uniform float uT;varying vec2 u;varying vec3 c;varying float st;void main(){float a=uT-P.w;float k=a/V.w;u=position.xy;st=S.w;if(a<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float dr=S.z;float e=dr>0.?(1.-exp(-dr*a))/dr:a;vec3 p=P.xyz+V.xyz*e;p.z+=C.w*a;float z=mix(S.x,S.y,k);vec4 m=viewMatrix*vec4(p,1.);
        if(S.w>.5){vec3 v=mat3(viewMatrix)*(V.xyz*exp(-dr*a)+vec3(0,0,C.w*.35));float l=length(v)+1e-4;vec3 d=v/l;vec3 x=normalize(cross(d,normalize(-m.xyz))+1e-5);m.xyz+=x*position.x*z+d*position.y*(z+l*.028);}else m.xy+=position.xy*z;
        float f=1.-k;c=C.rgb*f*f*smoothstep(0.,.04,k+.03);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 u;varying vec3 c;varying float st;void main(){float r=length(u);float k=max(0.,1.-r);k=st>.5?k*(1.+k*2.):k*k*(1.+k*2.5);gl_FragColor=vec4(c*k,0.);}`
    })); this.pm.frustumCulled = false; this.pm.renderOrder = 19; s.add(this.pm);
    // --- explosion flipbooks
    const EN = this.eN = 44, eg = QUAD(); this.eA = DYN(EN, 4); this.eB = DYN(EN, 4); eg.setAttribute('A', this.eA); eg.setAttribute('B', this.eB); this.es = []; assets.tex.boom.wrapS = THREE.ClampToEdgeWrapping;
    this.em = new THREE.Mesh(eg, new THREE.ShaderMaterial({
      uniforms: { t: { value: assets.tex.boom } }, depthWrite: false, transparent: true, ...PREMUL,
      vertexShader: `attribute vec4 A,B;varying vec2 u;varying float f,v,k;void main(){u=position.xy*.5+.5;f=B.x;v=B.z;k=B.w;vec4 m=viewMatrix*vec4(A.xyz,1.);float c=cos(B.y),s=sin(B.y);m.xy+=mat2(c,s,-s,c)*position.xy*A.w;m.z+=A.w*.35;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 u;varying float f,v,k;uniform sampler2D t;vec4 fr(float i){i=min(i,63.);vec2 c=vec2(mod(i,8.),floor(i/8.));vec2 q=clamp(u,.01,.99);vec2 w=vec2((c.x+q.x)/16.+v*.5,1.-(c.y+1.-q.y)/8.);return texture2D(t,w);}
        void main(){float i=floor(f);vec4 a=fr(i),b=fr(i+1.);vec4 c=mix(a,b,f-i);vec3 l=pow(max(c.rgb,1e-5),vec3(2.2));float h=max(l.r-.12,0.);l*=1.+h*5.5*exp(-f*.035);gl_FragColor=vec4(l*k,c.a);}`
    })); this.em.frustumCulled = false; this.em.renderOrder = 15; s.add(this.em);
    // --- nebula clouds we fly through
    const CN = this.cN = [12, 26, 38][q], cg = QUAD(); this.cA = DYN(CN, 4); this.cB = DYN(CN, 4); cg.setAttribute('A', this.cA); cg.setAttribute('B', this.cB); this.cs = [];
    this.cm = new THREE.Mesh(cg, new THREE.ShaderMaterial({
      uniforms: { t: { value: assets.tex.puff }, uA: { value: col('#fff') }, uB: { value: col('#fff') }, uK: { value: 0 }, uF: { value: 0 } }, depthWrite: false, transparent: true, ...PREMUL,
      vertexShader: `attribute vec4 A,B;varying vec2 u;varying float v,al,h;void main(){u=position.xy*.5+.5;v=B.x;h=B.z;vec4 m=viewMatrix*vec4(A.xyz,1.);float c=cos(B.y),s=sin(B.y);m.xy+=mat2(c,s,-s,c)*position.xy*A.w;float z=-m.z;al=smoothstep(6.,42.,z)*smoothstep(430.,270.,z)*B.w;gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 u;varying float v,al,h;uniform sampler2D t;uniform vec3 uA,uB;uniform float uK,uF;void main(){vec2 c=vec2(mod(v,2.),floor(v/2.));vec4 q=texture2D(t,(c+clamp(u,.015,.985))*.5);vec2 e=abs(u*2.-1.);float a=q.a*al*uK*smoothstep(1.,.72,max(e.x,e.y));vec3 k=mix(uA,uB,h)*q.r*q.r*(1.+uF*6.*h);gl_FragColor=vec4(k*a,a*.8);}`
    })); this.cm.frustumCulled = false; this.cm.renderOrder = 5; this.cm.visible = false; s.add(this.cm);
    // --- speed dust
    const L = 420, lp = new Float32Array(L * 6), le = new Float32Array(L * 2); for (let i = 0; i < L; i++) { const a = Math.random() * 6.283, r = 5 + Math.pow(Math.random(), .7) * 70, z = Math.random() * 260; for (let k = 0; k < 2; k++) { lp.set([Math.cos(a) * r, Math.sin(a) * r, z], i * 6 + k * 3); le[i * 2 + k] = k; } }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('e', new THREE.BufferAttribute(le, 1));
    this.dust = new THREE.LineSegments(lg, new THREE.ShaderMaterial({ uniforms: { uZ: { value: 0 }, uS: { value: 0 }, uC: { value: col('#bcd4ff') } }, transparent: true, depthWrite: false, ...ADD, vertexShader: `attribute float e;uniform float uZ,uS;varying float k;void main(){vec3 p=position;p.z=mod(p.z+uZ,260.)-230.;k=smoothstep(-230.,-90.,p.z)*(1.-e*.9);p.z-=e*uS;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying float k;uniform vec3 uC;void main(){gl_FragColor=vec4(uC*k*.55,0.);}` })); this.dust.frustumCulled = false; this.dust.renderOrder = 18; s.add(this.dust);
    // --- debris
    const dg = new THREE.TetrahedronGeometry(.5, 1), dp = dg.attributes.position; for (let i = 0; i < dp.count; i++) { const h = Math.sin(dp.getX(i) * 91.7 + dp.getY(i) * 47.3 + dp.getZ(i) * 13.1); dp.setXYZ(i, dp.getX(i) * (1.3 + h * .5), dp.getY(i) * .35, dp.getZ(i) * (.9 + h * .3)); } dg.computeVertexNormals();
    this.dN = 90; this.db = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ color: '#4a4d58', metalness: .85, roughness: .38, emissive: '#ff5a1e', emissiveIntensity: .25 }), this.dN); this.db.frustumCulled = false; this.ds = []; this.db.count = 0; s.add(this.db);
    // --- rocks
    this.rocks = []; this.rm = [0, 1, 2, 3].map(i => { const m = new THREE.InstancedMesh(assets.geo['rock' + i], assets.rockMaterial(i, '#fff', '#000'), 170); m.frustumCulled = false; m.count = 0; s.add(m); return m; });
    // --- gems
    this.gems = []; this.gm = new THREE.InstancedMesh(assets.geo.crystal, new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, env: { value: null } },
      vertexShader: `varying vec3 n,v,o;varying float s;void main(){vec4 w=instanceMatrix*vec4(position,1.);o=position;s=instanceMatrix[3].x;n=normalize(mat3(instanceMatrix)*normal);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `varying vec3 n,v,o;varying float s;uniform float uT;void main(){vec3 N=normalize(n);float f=1.-max(dot(N,v),0.);vec3 r=reflect(-v,N);float g=.5+.5*sin(r.x*7.+r.y*9.+uT*2.);vec3 c=mix(vec3(.02,.42,.62),vec3(.30,1.,.86),g)*(.45+f*1.6)+vec3(.8,1.,1.)*pow(max(dot(r,normalize(vec3(-.4,.8,.4))),0.),18.)*4.;c+=vec3(.1,.9,1.)*exp(-dot(o,o)*2.5)*1.1;gl_FragColor=vec4(c*1.25,1.);}`
    }), 160); this.gm.frustumCulled = false; this.gm.count = 0; s.add(this.gm);
  }
  // ---- immediate mode
  beam(a, b, w, c, k = 1, mode = 0, s = 0) { const n = this.n; if (n >= this.bN) return; this.n++; this.bA.setXYZ(n, a.x, a.y, a.z); this.bB.setXYZ(n, b.x, b.y, b.z); C.set(c); this.bC.setXYZW(n, C.r * k, C.g * k, C.b * k, mode); this.bW.setXYZ(n, w, 0, s); }
  spr(p, r, c, k = 1, mode = 5, s = 0, rot = 0) { const n = this.n; if (n >= this.bN) return; this.n++; this.bA.setXYZ(n, p.x, p.y, p.z); C.set(c); this.bC.setXYZW(n, C.r * k, C.g * k, C.b * k, mode); this.bW.setXYZ(n, r, rot, s); }
  // ---- particles
  part(x, y, z, vx, vy, vz, life, s0, s1, c, k = 1, drag = 0, streak = 0, scroll = 0) {
    const i = this.pi; this.pi = (i + 1) % this.pN; C.set(c); this.pP.setXYZW(i, x, y, z, this.t); this.pV.setXYZW(i, vx, vy, vz, life); this.pC.setXYZW(i, C.r * k, C.g * k, C.b * k, scroll); this.pS.setXYZW(i, s0, s1, drag, streak); if (i < this.pd0) this.pd0 = i; if (i > this.pd1) this.pd1 = i;
  }
  sparks(p, n, sp, c, k = 3, size = .09, life = .8, scroll = 0) { if (!this.q) n = Math.ceil(n * .55); for (let i = 0; i < n; i++) { rnd(T1); const s = sp * (.25 + Math.random() * .95); this.part(p.x, p.y, p.z, T1.x * s, T1.y * s, T1.z * s, life * (.4 + Math.random() * .8), size, size * .2, c, k, 2.2, 1, scroll); } }
  puffs(p, n, sp, c, k = .6, size = 1, life = .7, scroll = 0) { for (let i = 0; i < n; i++) { rnd(T1); const s = sp * Math.random(); this.part(p.x, p.y, p.z, T1.x * s, T1.y * s, T1.z * s, life * (.5 + Math.random() * .7), size * .4, size * (.8 + Math.random()), c, k, 2, 0, scroll); } }
  boom(p, r = 3, { scroll = 0, k = 1, dur = 1.15, shock = r > 2.4, sparks = 1, debris = r * 1.6, light = 1, c = '#ffb060' } = {}) {
    if (this.es.length >= this.eN) this.es.shift(); this.es.push({ p: V3(p.x, p.y, p.z), r: r * 1.55, t: 0, dur: dur * (.85 + Math.random() * .3) * Math.pow(r / 3, .25), rot: Math.random() * 6.28, v: Math.random() < .5 ? 0 : 1, k, scroll });
    this.sparks(p, Math.min(46, 9 * r) * sparks, 9 + r * 6, c, 4.5, .05 + r * .018, .75 + r * .08, scroll); this.puffs(p, 3, r * 2, '#ff7a30', 1.4, r * 1.6, .28, scroll);
    this.part(p.x, p.y, p.z, 0, 0, 0, .16, r * 3.6, r * 5, '#ffe2b8', 2.6, 0, 0, scroll);
    for (let i = 0; i < debris; i++) this.shard(p, 5 + r * 3, .16 + r * .06, scroll);
    if (r > 4) for (let i = 0; i < Math.min(26, r * 2.4) * (this.q ? 1 : .4); i++) { rnd(T1); const s = r * (1 + Math.random() * 3.4); this.part(p.x + T1.x * r * .4, p.y + T1.y * r * .4, p.z + T1.z * r * .4, T1.x * s, T1.y * s, T1.z * s, 1.3 + Math.random() * 1.7, .10 + r * .012, .03, Math.random() < .3 ? '#fff0c8' : c, 2.6, 1.1, 0, scroll); }
    if (shock) { this.g.shock(p, clamp(r / 7, .25, 1.25)); this.rings.push({ p: V3(p.x, p.y, p.z), t: 0, r: r * 3.2, c, scroll }); } if (light) this.g.flashLight(p, c, r * 60);
  }
  rings = [];
  shard(p, sp, size, scroll = 0) { if (this.ds.length >= this.dN) this.ds.shift(); rnd(T1); const s = sp * (.3 + Math.random()); this.ds.push({ p: V3(p.x, p.y, p.z), v: V3(T1.x * s, T1.y * s, T1.z * s + scroll), a: V3(Math.random() * 9, Math.random() * 9, Math.random() * 9), r: V3(), s: size * (.5 + Math.random() * 1.3), t: 1.2 + Math.random() }); }
  // ---- rocks & gems
  rock(o) { const r = { x: 0, y: 0, z: -420, s: 2, k: 0, vx: 0, vy: 0, vz: 0, a: Math.random() * 6, b: Math.random() * 6, wa: (Math.random() - .5) * 1.4, wb: (Math.random() - .5) * 1.4, hp: 0, deco: false, ...o }; this.rocks.push(r); return r; }
  setRockLook(c, rim) { this.rm.forEach((m, i) => { m.material.color.set(i === 3 ? '#ffffff' : c); m.material.userData.u.uRim.value.set(rim).multiplyScalar(i === 3 ? .4 : .13); }); }
  gem(x, y, z, v = 1) { if (this.gems.length < 160) this.gems.push({ x, y, z, v, a: Math.random() * 6, pull: 0 }); }
  setClouds(o) { this.cm.visible = !!o; this.cs = []; if (!o) return; const u = this.cm.material.uniforms; u.uA.value.set(o.a); u.uB.value.set(o.b); u.uK.value = o.k; const n = Math.round(this.cN * (o.n ?? 1)); for (let i = 0; i < n; i++) { const c = {}; this._cloud(c, o); c.z = -430 * (i / n); this.cs.push(c); } this.co = o; }
  _cloud(c, o) { const a = Math.random() * 6.283, r = (o.gap ?? 24) + Math.random() * 46; c.x = Math.cos(a) * r * 1.35; c.y = Math.sin(a) * r * .9; c.z = -430; c.s = 26 + Math.random() * 34; c.v = Math.random() * 4 | 0; c.rot = Math.random() * 6.28; c.w = (Math.random() - .5) * .05; c.h = Math.random(); c.al = .5 + Math.random() * .5; }
  clear() { this.rocks.length = this.gems.length = this.es.length = this.ds.length = this.rings.length = 0; }

  update(dt, speed) {
    const t = this.t += dt; this.speed = speed; this.pm.material.uniforms.uT.value = t; this.bm.material.uniforms.uT.value = t; this.gm.material.uniforms.uT.value = t;
    const U = this.dust.material.uniforms; U.uZ.value = (U.uZ.value + dt * speed * 1.25) % 260; U.uS.value = Math.min(46, speed * .055);
    let i = 0; for (const e of this.es) { e.t += dt / e.dur; e.p.z += e.scroll * dt; if (e.t >= 1) continue; this.eA.setXYZW(i, e.p.x, e.p.y, e.p.z, e.r); this.eB.setXYZW(i, e.t * 63, e.rot, e.v, e.k); i++; } this.es = this.es.filter(e => e.t < 1); this.em.geometry.instanceCount = i; this.eA.needsUpdate = this.eB.needsUpdate = true;
    for (const r of this.rings) { r.t += dt * 2.2; r.p.z += r.scroll * dt; const k = 1 - r.t; if (k > 0) this.spr(r.p, r.r * (1 - k * k * k), r.c, k * k * 1.8, M.RING, k * .5); } this.rings = this.rings.filter(r => r.t < 1);
    if (this.cm.visible) { i = 0; for (const c of this.cs) { c.z += speed * dt * .82; if (c.z > 10) this._cloud(c, this.co); c.rot += c.w * dt; this.cA.setXYZW(i, c.x, c.y, c.z, c.s); this.cB.setXYZW(i, c.v, c.rot, c.h, c.al); i++; } this.cm.geometry.instanceCount = i; this.cA.needsUpdate = this.cB.needsUpdate = true; }
    i = 0; for (const d of this.ds) { if (d.s > .3 && Math.random() < dt * 34) this.part(d.p.x, d.p.y, d.p.z, d.v.x * .2, d.v.y * .2, d.v.z * .5, .55, d.s * .55, d.s * .1, d.t > .9 ? '#ffb060' : '#ff5a1e', 1.3, 1, 0); d.t -= dt; d.p.addScaledVector(d.v, dt); d.r.addScaledVector(d.a, dt); D.position.copy(d.p); D.rotation.set(d.r.x, d.r.y, d.r.z); D.scale.setScalar(d.s * clamp(d.t * 2)); D.updateMatrix(); this.db.setMatrixAt(i++, D.matrix); } this.ds = this.ds.filter(d => d.t > 0); this.db.count = i; this.db.instanceMatrix.needsUpdate = true;
    const cnt = [0, 0, 0, 0]; for (const r of this.rocks) { r.z += (speed + r.vz) * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.a += r.wa * dt; r.b += r.wb * dt; if (cnt[r.k] >= 170) continue; D.position.set(r.x, r.y, r.z); D.rotation.set(r.a, r.b, 0); D.scale.setScalar(r.s * clamp((r.z + 470) / 60)); D.updateMatrix(); this.rm[r.k].setMatrixAt(cnt[r.k]++, D.matrix); }
    this.rocks = this.rocks.filter(r => r.z < 25 && !r.dead); this.rm.forEach((m, k) => { m.count = cnt[k]; m.instanceMatrix.needsUpdate = true; });
    i = 0; for (const g of this.gems) { D.position.set(g.x, g.y, g.z); D.rotation.set(.35, t * 2.2 + g.a, .2); D.scale.setScalar(.52 + (g.v > 1 ? .35 : 0)); D.updateMatrix(); this.gm.setMatrixAt(i++, D.matrix); T2.set(g.x, g.y, g.z); if (g.z > -260) this.spr(T2, 1.5, '#28d8ff', .34, M.GLOW); } this.gm.count = i; this.gm.instanceMatrix.needsUpdate = true;
  }
  flush() {
    this.bm.geometry.instanceCount = this.n; for (const [a, k] of [[this.bA, 3], [this.bB, 3], [this.bC, 4], [this.bW, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * k); a.needsUpdate = true; } this.n = 0;
    if (this.pd1 >= this.pd0) { for (const a of [this.pP, this.pV, this.pC, this.pS]) { a.clearUpdateRanges(); a.addUpdateRange(this.pd0 * 4, (this.pd1 - this.pd0 + 1) * 4); a.needsUpdate = true; } this.pd0 = this.pN; this.pd1 = 0; }
  }
}
export function rnd(v) { const z = Math.random() * 2 - 1, a = Math.random() * 6.283, k = Math.sqrt(1 - z * z); return v.set(Math.cos(a) * k, Math.sin(a) * k, z); }
