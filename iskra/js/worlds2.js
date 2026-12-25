// Three more worlds: a drowned neon city, a crystal canyon under the aurora, a battle of two fleets.
// Every entry has build / tick / free and runs with the World instance as `this`.
import * as THREE from 'three';
import { V3, col, clamp, lerp, smooth, damp, ADD, PREMUL, NOISE, SKYFN } from './gfx.js';
import { M, rnd } from './fx.js';
import { SEA, worldly, WU, jellyMat } from './worlds.js';
const R = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), TAU = Math.PI * 2, A = V3(), B = V3(), C = V3(), D = new THREE.Object3D();
export const hash = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** instanced copies of a mesh with one random number per copy */
export function many(w, geo, mat, N, order) {
  const g = geo.clone(), a = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aS', a);
  const m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; m.count = 0; m.userData.own = 1; if (order) m.renderOrder = order; w.root.add(m);
  m.put = (x, y, z, s, sy, ry, seed, rx = 0, rz = 0) => { if (m.count >= N) return; D.position.set(x, y, z); D.rotation.set(rx, ry, rz); D.scale.set(s, sy, s); D.updateMatrix(); a.setX(m.count, seed); m.setMatrixAt(m.count++, D.matrix); };
  m.done = () => { m.instanceMatrix.needsUpdate = a.needsUpdate = true; }; return m;
}
/** object space position, normal and seed for procedural detail on instanced meshes */
export const local = (m, key, frag, extra = '', uni = {}) => {
  const p = m.onBeforeCompile; m.onBeforeCompile = s => {
    p?.(s); Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aS;varying float vS;varying vec3 vO,vN0,vSc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;vO=position;vN0=normal;\n#ifdef USE_INSTANCING\nvSc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));\n#else\nvSc=vec3(1.);\n#endif\n');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + 'varying float vS;varying vec3 vO,vN0,vSc;' + extra).replace(/totalEmissiveRadiance\+=uGlow\*gm\*gm[^;]*;/, frag);
  }; m.customProgramCacheKey = () => key; return m;
};

/** still water, wet with rain, or a frozen lake: real reflections of everything above */
export function floor(w, S, ice) {
  const u = { ...w.gfx.mirU, tSky: w.gfx.skyU.tSky, uGain: w.gfx.skyU.uGain, uT: { value: 0 }, uD: { value: 0 }, uHz: { value: col(S.haze) }, uHd: { value: S.hazeD || 520 }, uA: { value: col(S.accent) }, uSun: { value: w.gfx.sunDir }, uSunC: { value: w.gfx.sunCol }, uP: { value: Array.from({ length: 8 }, () => V3(0, 0, -9e3)) }, uL: { value: col('#000') }, uLp: { value: V3() }, uShip: { value: V3() } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2600, 2600, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: u, defines: ice ? { ICE: 1 } : S.calm ? { CALM: 1 } : {}, vertexShader: 'varying vec3 wp;void main(){vec4 p=modelMatrix*vec4(position,1.);wp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: '#ifdef CALM\n#define SWELL .007\n#else\n#define SWELL .021\n#endif\n' + NOISE + SKYFN + `varying vec3 wp;uniform sampler2D tMir;uniform mat4 uMir;uniform float uMk,uT,uD,uHd;uniform vec3 uHz,uA,uSun,uSunC,uP[8],uL,uLp,uShip;
    vec2 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(h21(i+g),h21(i+g+41.7));float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
    vec3 mirror(vec2 g,float D,float lod,vec3 rf){vec4 q=uMir*vec4(wp,1.);vec2 u=q.xy/q.w;vec2 k=vec2(.55,1.25)*14./(14.+D);u+=g*k;vec4 s=vec4(0);float t=0.;for(int i=-3;i<=3;i++){float x=float(i);float w=1.-abs(x)*.22;s+=texture2DLodEXT(tMir,clamp(u+vec2(0.,x*.0055*lod),.002,.998),lod+abs(x)*.35)*w;t+=w;}s/=t;s*=uMk;vec3 b=sky(rf);return b*(1.-clamp(s.a,0.,1.))+s.rgb;}
    void main(){vec3 V=cameraPosition-wp;float D=length(V);V/=D;vec2 q=vec2(wp.x,wp.z-uD);float near=smoothstep(130.,14.,D);vec2 g=vec2(0);vec3 c;
    #ifdef ICE
      float sn=fbm2(q*.035+3.1);float edge=smoothstep(12.,34.,abs(wp.x)+sn*10.);float drift=smoothstep(.50,.66,sn+edge*.42+(vn2(q*vec2(.9,.22))-.5)*.16);
      g=(vec2(vn2(q*1.7),vn2(q*1.7+17.))-.5)*.035+(vec2(vn2(q*.23),vn2(q*.23+9.))-.5)*.05;
      vec3 N=normalize(vec3(-g.x,1.,-g.y));vec3 rf=reflect(-V,N);rf.y=abs(rf.y)+.01;float F=.05+.95*pow(max(1.-max(dot(N,V),0.),1e-5),5.);
      vec2 pr=V.xz/max(V.y,.08);float fw=max(length(dFdx(q)),length(dFdy(q)));vec3 deep=vec3(.004,.030,.055);float cr=0.;
      for(int l=0;l<3;l++){float z=float(l);vec2 p=q-pr*min(z*.55,.55*z*9./(9.+D*.02));vec2 v=vor(p*(.13+z*.07)+z*13.7+(vec2(vn2(p*.6),vn2(p*.6+5.))-.5)*.35);float e=v.y-v.x;float w=.012+fw*.10;float L=smoothstep(w,0.,e)*(1.-z*.28)+smoothstep(.16+z*.05,0.,e)*.13;cr+=L*smoothstep(260.,60.,D)*smoothstep(.30,.72,vn2(p*.045+z*9.));
        float bub=smoothstep(.16,.10,length(fract(p*.7+z*.37)-.5)*(1.+h21(floor(p*.7+z*.37))*3.));deep+=vec3(.05,.12,.16)*bub*.16*near;}
      deep+=vec3(.03,.13,.19)*pow(fbm2(q*.05-pr*.05),2.)*1.6;vec3 body=deep+vec3(.34,.62,.78)*cr*.22;c=mix(body,mirror(g,D,1.1,rf),clamp(F+.10,0.,1.));
      float gr=vn2(q*3.1)*.5+vn2(q*9.)*.5;vec2 sg=vec2(dFdx(sn),dFdy(sn));vec3 up=sky(vec3(0.,1.,0.));float lit=clamp(.55+(vn2(q*vec2(.9,.22)+vec2(.35,0.))-vn2(q*vec2(.9,.22)))*1.6,0.,1.4);vec3 snow=(up*1.5+uSunC*vec3(.75,.95,1.25)*(.12+.18*max(0.,uSun.y))*lit+vec3(.030,.075,.140)+uA*vec3(.0,.05,.04))*(.80+.28*gr);float gl=step(.985,h21(floor(q*7.)))*pow(h21(floor(q*7.)+floor(vec2(V.x,V.z)*40.)),6.)*near;c=mix(c,snow+vec3(gl)*1.6,drift);
      vec3 l=uLp-wp;c+=uL*exp(-dot(l,l)*.0016)*mix(.12,.22,drift);
    #else
      float f=.10,a=.4,w=1.;for(int i=0;i<7;i++){vec2 d=vec2(sin(a),cos(a));float x=dot(d,q)*f*6.28+uT*(1.+float(i)*.55)+float(i)*2.1;g+=d*cos(x)*w*SWELL*smoothstep(1.2,.3,f*length(fwidth(q))*3.);a+=2.4;f*=1.55;w*=.80;}
#ifndef CALM
      for(int l=0;l<3;l++){float k=l==0?.42:l==1?.71:1.13;vec2 p=q*k+float(l)*7.3,id=floor(p),r=fract(p)-.5;float h=h21(id);float t=fract(uT*(.9+h*.6)+h*9.);vec2 o=(vec2(h21(id+3.3),h21(id+7.9))-.5)*.55;vec2 d=r-o;float e=length(d);float R=t*.40;float wv=sin((e-R)*70.)*exp(-pow(abs((e-R)*17.),2.))*(1.-t)*smoothstep(.5,.4,max(abs(r.x),abs(r.y)));g+=d/(e+1e-3)*wv*.22*smoothstep(120.,20.,D);}
    #endif
      float fo=0.;for(int i=0;i<8;i++){vec3 o=uP[i];if(o.z<-2e3)continue;vec2 d=wp.xz-o.xy;float r=length(d)-o.z;float wv=sin(r*1.3-uT*7.)*exp(-max(r,0.)*.16)*step(0.,r);g+=normalize(d+.01)*wv*.10;fo+=smoothstep(2.4,0.,abs(r))*(.4+.6*vn2(q*2.3))*.7;}
      vec3 N=normalize(vec3(-g.x,1.,-g.y));vec3 rf=reflect(-V,N);rf.y=abs(rf.y)+.01;float F=.045+.955*pow(max(1.-max(dot(N,V),0.),1e-5),4.2);vec3 mr=mirror(g*1.6,D,1.25,rf);vec4 qq=uMir*vec4(wp,1.);vec3 hzg=texture2DLodEXT(tMir,clamp(qq.xy/qq.w,.02,.98),6.).rgb*uMk;
      vec3 body=vec3(.003,.007,.014)+hzg*vec3(.05,.07,.10);c=mix(body,mr*1.12,clamp(F+.07,0.,1.));c+=(hzg*.5+vec3(.05,.07,.10))*clamp(fo,0.,1.);
    #ifdef CALM
      {float e=fbm2(q*.055+vec2(uT*.03,0.));float v=abs(vn2(q*.42+vec2(uT*.13,e*5.))-.5);float al=smoothstep(.10,.0,v)*smoothstep(.42,.72,e);float w=0.;for(int i=0;i<8;i++){vec3 o=uP[i];if(o.z<-2e3)continue;w+=exp(-pow(max(length(wp.xz-o.xy)-o.z,0.)*.20,1.4));}float sh=exp(-pow(length((wp.xz-vec2(uShip.x,-6.))*vec2(1.,.45))*.13,2.));c+=uA*(al*.34+al*w*1.5+min(w,1.)*.05+sh*(.06+al*1.6)*(.35+uShip.y))*smoothstep(260.,40.,D);}
    #endif
float low=uShip.y;float sd=length((wp.xz-vec2(uShip.x,-8.))*vec2(1.,.5));c+=(hzg*.4+vec3(.10,.13,.18))*low*smoothstep(.6,.95,sin(sd*2.1-uT*17.)*.5+.5)*smoothstep(11.,3.,sd)*vn2(q*2.1);
      vec3 l=uLp-wp;c+=uL*exp(-dot(l,l)*.0016)*(.10+.30*vn2(q*3.));
    #endif
      float hz=D/uHd;vec3 hc=uHz;
      #ifdef CALM
      hz*=1.35;hc=skyH(V)*.35+sky(normalize(vec3(-V.x,.03,-V.z)))*.65;
      #endif
      c=mix(c,hc,1.-exp(-hz*hz));gl_FragColor=vec4(c,1.);}`
  })); m.position.y = SEA; m.frustumCulled = false; m.userData.own = 1; w.root.add(m); w.fl = m; w.flU = u; w.gfx.noMirror = [m]; return m;
}
/** rain or snow in a box that travels with the camera */
export function fall(w, snow, n, c) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('o', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = w.faU = { uT: { value: 0 }, uV: { value: V3() }, uO: { value: V3() }, uC: { value: col(c) }, uK: { value: 1 } }; const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: u, defines: snow ? { SNOW: 1 } : {}, transparent: true, depthWrite: false, ...ADD,
    vertexShader: `attribute vec4 o;uniform vec3 uV,uO;uniform float uT;varying vec2 q;varying float al;const vec3 BX=vec3(64.,44.,110.);void main(){vec3 p=o.xyz*BX+uO*(.8+.4*o.w);
    #ifdef SNOW
      p.x+=sin(uT*(.6+o.w)+o.w*40.)*1.6;p.y+=cos(uT*(.5+o.x)+o.y*40.)*.8;
    #endif
      p=mod(p-cameraPosition+BX*.5,BX)-BX*.5+cameraPosition-vec3(0.,0.,48.);vec3 v=uV*(.8+.4*o.w);
    #ifdef SNOW
      vec3 e=v*.010;float w=.026+.05*o.w*o.w;
    #else
      vec3 e=v*.017;float w=.011+.012*o.w;
    #endif
      vec4 a=viewMatrix*vec4(p,1.),b=viewMatrix*vec4(p+e,1.);float d=-a.z;w*=1.+max(0.,d-14.)*.03;vec2 s=b.xy/-min(b.z,-.1)-a.xy/-min(a.z,-.1);vec2 n=normalize(vec2(-s.y,s.x)+1e-5),l=normalize(s+1e-5);
      float L=length(e);vec4 c=mix(a,b,position.y);c.xy+=n*position.x*w+l*(position.y-.5)*w*2.;q=vec2(position.x,position.y*2.-1.);al=smoothstep(1.5,7.,d)*smoothstep(104.,50.,d);if(d<1.||-b.z<1.)c=vec4(0.,0.,9.,1.);gl_Position=projectionMatrix*c;}`,
    fragmentShader: `varying vec2 q;varying float al;uniform vec3 uC;uniform float uK;void main(){
    #ifdef SNOW
      float k=exp(-q.x*q.x*3.5)*smoothstep(1.,.35,abs(q.y));gl_FragColor=vec4(uC*k*al*uK*.85,0.);
    #else
      float k=exp(-q.x*q.x*3.)*smoothstep(1.,.2,abs(q.y));gl_FragColor=vec4(uC*k*al*uK*.30,0.);
    #endif
    }`
  })); m.frustumCulled = false; m.renderOrder = 30; m.userData.own = 1; w.root.add(m); w.fa = m; w.gfx.noMirror?.push(m); return m;
}
const HOLO = `float sl=.72+.28*sin(gl_FragCoord.y*1.6-uT*8.);float gt=step(.985,h11(floor(uT*13.)+floor(p.y*7.)*1.7));`;

/** neon signs: words and pictures drawn once into an atlas */
function signs(aniso) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 1024); x.lineJoin = x.lineCap = 'round'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const F = (s, w = 800) => `${w} ${s}px Unbounded,"Golos Text",sans-serif`, neon = (f, lw = 9) => { x.strokeStyle = 'rgba(255,0,0,.35)'; x.lineWidth = lw * 3; f(); x.strokeStyle = 'rgb(255,0,0)'; x.lineWidth = lw; f(); x.strokeStyle = 'rgb(255,255,0)'; x.lineWidth = lw * .35; f(); };
  const cell = (i, f) => { x.save(); x.beginPath(); x.rect(i % 8 * 256, (i / 8 | 0) * 512, 256, 512); x.clip(); x.translate(i % 8 * 256 + 128, (i / 8 | 0) * 512 + 256); x.strokeStyle = 'rgba(255,0,0,.8)'; x.lineWidth = 5; x.strokeRect(-116, -244, 232, 488); f(); x.restore(); };
  const vert = (s, z = 92) => { const n = s.length, h = Math.min(z, 440 / n); x.font = F(h * .92); neon(() => [...s].forEach((l, k) => x.strokeText(l, 0, (k - (n - 1) / 2) * h)), 5); };
  const P = (...a) => () => { for (const l of a) { x.beginPath(); l.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y)); x.stroke(); } }, arc = (X, Y, r, a = 0, b = TAU) => () => { x.beginPath(); x.arc(X, Y, r, a, b); x.stroke(); };
  cell(0, () => vert('ИСКРА')); cell(1, () => vert('МАЯК', 100)); cell(2, () => vert('НЕ ГАСНИ', 60)); cell(3, () => vert('ДОМ', 120)); cell(4, () => vert('СВЕТ', 104)); cell(5, () => vert('ЛИРА', 104));
  cell(6, () => { neon(arc(0, -60, 84)); neon(arc(0, -60, 52)); neon(P([[0, -200], [0, -130]], [[0, 10], [0, 80]], [[-140, -60], [-70, -60]], [[70, -60], [140, -60]])); x.font = F(56); neon(() => x.strokeText('07', 0, 160), 4); });
  cell(7, () => { neon(P([[-80, 20], [-40, -70], [40, -90], [84, -30], [40, 10], [-20, 26], [-80, 20], [-104, 60], [-110, -10], [-80, 20]])); neon(arc(44, -46, 7)); x.font = F(44); neon(() => x.strokeText('РЫБА', 0, 130), 4); neon(P([[-90, 200], [-45, 185], [0, 200], [45, 185], [90, 200]])); });
  cell(8, () => { x.font = F(118); neon(() => x.strokeText('星', 0, -120), 6); neon(() => x.strokeText('光', 0, 30), 6); neon(P([[-80, 150], [80, 150]], [[-80, 180], [80, 180]])); });
  cell(9, () => { for (let i = 0; i < 6; i++) neon(arc(0, 60, 26 + i * 26, Math.PI * 1.1, Math.PI * 1.9), 7); neon(arc(0, 60, 9)); x.font = F(40); neon(() => x.strokeText('ЭФИР', 0, 160), 4); });
  cell(10, () => { neon(P([[0, -200], [46, -70], [180, -70], [70, 10], [112, 140], [0, 60], [-112, 140], [-70, 10], [-180, -70], [-46, -70], [0, -200]].map(([a, b]) => [a * .6, b * .8]))); x.font = F(40); neon(() => x.strokeText('24 ЧАСА', 0, 190), 4); });
  cell(11, () => { neon(P([[-60, -60], [-46, 90], [46, 90], [60, -60], [-60, -60]])); neon(arc(66, 10, 34, -1.3, 1.5)); for (const k of [-30, 0, 30]) neon(P([[k, -90], [k + 12, -120], [k - 8, -150], [k + 6, -184]]), 6); x.font = F(46); neon(() => x.strokeText('КОФЕ', 0, 160), 4); });
  cell(12, () => vert('ТЕПЛО', 92)); cell(13, () => vert('ВРЕМЯ', 92)); cell(14, () => vert('ПРИЧАЛ', 78)); cell(15, () => { x.font = F(150); neon(() => x.strokeText('∞', 0, -20), 8); neon(arc(0, -20, 104)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

export const EXT = {
  city: {
    build(S) {
      const w = this; floor(w, S, false); fall(w, false, [500, 1100, 1900][this.gfx.q], '#b9d4ff'); this.gfx.mirY = SEA; const u = this.cu = WU({ uHz: { value: col(S.haze) }, uHd: { value: S.hazeD || 520 } }); this.inst = {};
      const win = `{vec3 nc=vS<.33?vec3(.10,.85,1.):vS<.60?vec3(1.,.10,.55):vS<.80?vec3(.55,.25,1.):vec3(1.,.50,.12);float run=.55+.75*pow(fract(vO.y*.011-uT*.22+vS*7.),6.);vec2 bp=vec2(abs(vN0.x)>.6?vO.z:vO.x,vO.y);float bill=step(.34,h21(floor(bp*vec2(.9,1.3))+floor(uT*(.5+vS)+vS*50.)))*(.6+.4*sin(bp.y*7.-uT*9.))*.42;totalEmissiveRadiance+=nc*gm*gm*5.2*mix(run,bill,step(.5,fract(vS*17.)));
        float gls=smoothstep(.22,.12,texture2D(roughnessMap,vRoughnessMapUv).g)*step(abs(vN0.y),.5);if(gls>.01){float cy=vO.y*vSc.y;float hx=abs(vN0.x)>.7?vO.z:abs(vN0.z)>.7?vO.x:atan(vO.x,vO.z)*9.;vec2 g=vec2(hx*vSc.x/1.55+31.,cy/2.7);vec2 id=floor(g),f=fract(g);vec2 fw=fwidth(g);float side=dot(sign(vN0.xz),vec2(1.7,3.1));float h=h21(id+vS*173.+side);float fl=h21(vec2(id.y,vS*91.+side));float lit=step(1.-(.20+.42*fl*fl),h);
          vec2 e=smoothstep(vec2(.10,.16)-fw,vec2(.10,.16)+fw,f)*smoothstep(vec2(.10,.12)-fw,vec2(.10,.12)+fw,1.-f);float k=e.x*e.y;float far=smoothstep(.35,1.1,max(fw.x,fw.y));float h2=h21(id*1.7+9.);vec3 wc=mix(vec3(1.,.58,.24),mix(vec3(.55,.80,1.),nc,.45),step(.62,h2));float fk=.8+.2*step(.04,h21(vec2(h*77.,floor(uT*6.))));float room=.45+.75*h2;vec3 near=wc*k*lit*room*fk*(.55+.6*f.y);vec3 av=mix(vec3(1.,.62,.34),nc,.35)*.20*(.4+1.4*fl*fl);totalEmissiveRadiance+=mix(near*1.5,av,far)*gls;}}`;
      for (const [n, N] of [['tower0', 46], ['tower1', 46], ['tower2', 46], ['tower3', 40], ['bridge', 26]]) this.inst[n] = many(w, this.as.geo[n], local(worldly(this.as.material(n, { power: 6, rim: S.rim, rimK: .06, env: .75 }), u, { haze: 1, key: 'city' }), 'city', win), N);
      // signs and the hologram whale
      this.sg = signs(4); this.hu = { t: { value: this.sg }, uT: { value: 0 }, uHz: u.uHz, uHd: u.uHd }; const q = new THREE.PlaneGeometry(1, 2);
      this.inst.sign = many(w, q, new THREE.ShaderMaterial({
        uniforms: this.hu, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD, vertexShader: 'attribute float aS;varying vec2 p;varying float s,d;void main(){p=uv;s=aS;vec4 q=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}',
        fragmentShader: NOISE + `varying vec2 p;varying float s,d;uniform sampler2D t;uniform float uT,uHd;void main(){float n=floor(fract(s*7.13)*16.);float sl=.80+.20*sin(p.y*260.-uT*9.);float g=step(.982,h11(floor(uT*11.)+floor(p.y*18.)*1.7+s*31.));vec2 u=p;if(!gl_FrontFacing)u.x=1.-u.x;u.x+=g*.05;u.x=clamp(u.x,.004,.996);vec2 a=(vec2(mod(n,8.),1.-floor(n/8.))+u)/vec2(8.,2.);vec4 c=texture2D(t,a);vec3 k=s<.3?vec3(.15,.85,1.):s<.55?vec3(1.,.13,.55):s<.8?vec3(1.,.42,.12):vec3(.45,.35,1.);float fl=.82+.18*sin(uT*31.+s*90.)*step(.7,fract(s*13.));float al=exp(-pow(abs(d/(uHd*1.25)),2.));
          gl_FragColor=vec4((k*c.r*2.3+vec3(1.,.95,.9)*c.g*1.6+k*(.035+.03*sin(p.y*44.+uT*2.)))*sl*fl*al,0.);}`
      }), 34, 5);
      const hw = this.hw = new THREE.Mesh(this.as.geo.whale, new THREE.ShaderMaterial({
        uniforms: { uT: this.hu.uT, uHd: u.uHd }, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...ADD,
        vertexShader: `uniform float uT;varying vec3 n,v,p;void main(){vec3 q=position;float k=smoothstep(-7.,9.,q.z),w=uT*1.05;q.y+=sin(w-q.z*.21)*k*k*1.9;float f=smoothstep(1.8,6.5,abs(q.x))*(1.-smoothstep(1.,5.,q.z));q.y+=(sin(w*.8+.9)*1.5+.35)*f*f*1.6;p=q;vec4 a=modelMatrix*vec4(q,1.);n=normalize(mat3(modelMatrix)*normal);v=cameraPosition-a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,
        fragmentShader: NOISE + `varying vec3 n,v,p;uniform float uT,uHd;void main(){float D=length(v);float f=1.-abs(dot(normalize(n),v/D));${HOLO}vec2 g=abs(fract(p.xz*.9)-.5);float gr=smoothstep(.06,.0,min(g.x,g.y))*.5;float sw=pow(fract(p.z*.05-uT*.12),18.);vec3 c=mix(vec3(.08,.65,1.),vec3(1.,.2,.75),smoothstep(-3.,3.,p.y+sin(p.z*.3+uT)));gl_FragColor=vec4(c*(pow(max(f,1e-5),1.8)*1.0+.035+gr*.30+sw*1.1)*sl*(1.-gt*.7)*exp(-pow(abs(D/(uHd*1.5)),2.))*1.15,0.);}`
      })); hw.frustumCulled = false; hw.renderOrder = 6; this.root.add(hw); this.hwz = -990; this.cars = Array.from({ length: [40, 90, 130][this.gfx.q] }, (_, i) => ({ l: i % 6, z: -R(900), v: R(34, 60) })); this.bz = Array.from({ length: 9 }, (_, i) => ({ z: -120 - i * 105, y: R(26, 56), a: R(-.03, .03), s: R() })); this.land = [];
    },
    restart() { this.dist = 0; },
    tick(dt, spd, g) {
      const t = this.t, F = this.fx, p = g.p, u = this.flU, I = this.inst; u.uT.value = t; u.uD.value = this.dist % 40960; this.fl.position.x = this.gfx.cam.position.x; this.fl.position.z = this.gfx.cam.position.z - 900; this.cu.uT.value = t; this.hu.uT.value = t; const low = smooth(-3.8, -7.2, p.y) * (p.alive ? 1 : 0); u.uShip.value.set(p.x, low, 0); u.uL.value.copy(this.gfx.pts[1].color).multiplyScalar(Math.min(3, this.gfx.pts[1].intensity * .012)); u.uLp.value.copy(this.gfx.pts[1].position);
      this.land = this.land.filter(o => (o.t += dt) < 2.2); u.uP.value.forEach((v, i) => { const o = this.land[i]; if (o) { o.z += spd * dt; v.set(o.x, o.z, o.t * 15); } else v.set(0, 0, -9e3); });
      for (const n in I) I[n].count = 0; const STEP = 34, r0 = Math.floor(this.dist / STEP), z0 = this.dist - r0 * STEP;
      for (let k = -1; k < 24; k++) for (const s of [-1, 1]) for (let j = 0; j < 3; j++) {
        if (j && (r0 + k) % 2 !== j % 2) continue; const row = r0 + k, h = hash(row * 7.3 + s * 3.1 + j * 17.7), h2 = hash(row * 3.7 + s * 11.3 + j * 5.1), h3 = hash(row * 9.1 + s * 2.3 + j), z = z0 - k * STEP + h2 * 8, x = s * (39 + j * 46 + h * 9 + (row % 9 === 4 && !j ? 22 : 0)), n = 'tower' + Math.floor(h3 * 3.999); if (z < -780) continue;
        I[n].put(x, SEA - 2, z, .92 + h * .35 + j * .22, (.62 + h2 * .75) * (1 + j * .55), Math.floor(h * 4) * Math.PI / 2, h2 * .999); if (j === 0 && h3 > .30 && k < 21) { const w = 5.5 + h * 5; I.sign.put(s * (25.5 + (1 - h) * 3), SEA + 10 + h2 * 26 + w, z + 13, w, w, 0, hash(row * 1.9 + s), 0, 0); }
      }
      for (const b of this.bz) { b.z += spd * dt; if (b.z > 40) { b.z -= 945; b.y = R(26, 60); b.s = R(); } I.bridge.put(0, b.y, b.z, 1, 1, 0, b.s, 0, b.a); }
      for (const o of this.obs) { const zp = o.z; o.z += spd * dt; o.a += o.w * dt; I.bridge.put(-Math.sin(o.a) * (o.off - 1.2), Math.cos(o.a) * (o.off - 1.2), o.z, 1, 1, 0, .4, 0, o.a); for (const q of [-1, 1]) F.spr(A.set(q * 13 * Math.cos(o.a) - Math.sin(o.a) * (o.off - 3.2), Math.cos(o.a) * (o.off - 3.2) + q * 13 * Math.sin(o.a), o.z + 2.6), 1.6 + .5 * Math.sin(t * 9), '#ff5a3a', 1.4); this.bar(o, zp, g, 2.7); } this.obs = this.obs.filter(o => o.z < 34);
      this.hwz += spd * .5 * dt; if (this.hwz > 90) { this.hwz = -760; this.hwx = R(-14, 14); } this.hw.position.set((this.hwx || 6) + Math.sin(t * .2) * 6, 34 + Math.sin(t * .4) * 3, this.hwz); this.hw.rotation.set(Math.sin(t * .3) * .08, 1.02 + Math.sin(t * .17) * .16, .10 + Math.sin(t * .23) * .10); this.hw.scale.setScalar(3.4); A.set(this.hw.position.x, SEA + 1, this.hwz); B.copy(this.hw.position); F.beam(A, B, 11, '#3fb8ff', .10, M.TRAIL, .3);
      // traffic, searchlights, splashes
      for (const c of this.cars) { const s = c.l < 3 ? -1 : 1, dir = c.l % 2 ? 1 : -1; c.z += (spd + dir * c.v) * dt; if (c.z > 30) c.z -= 930; if (c.z < -900) c.z += 930; const x = s * (24.5 + (c.l % 3) * 2.6), y = 6 + (c.l % 3) * 9; A.set(x, y, c.z); B.set(x, y, c.z + (dir > 0 ? 7 : -7)); const f = Math.exp(-Math.pow(c.z / 480, 2)); F.beam(A, B, .55, dir > 0 ? '#ffd9a0' : '#ff2f3a', 1.8 * f, M.TRAIL, 1); }
      for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, z = -(((i * 210 - this.dist * .9) % 840 + 840) % 840) - 20, a = Math.sin(t * (.22 + i * .05) + i * 2) * .5; A.set(s * 48, 40, z); B.set(s * 48 + Math.sin(a) * 260 * -s, 40 + Math.cos(a) * 260, z - 60); F.beam(A, B, 7, i % 2 ? '#7fc6ff' : '#ff9ad0', .16 * Math.exp(-Math.pow(z / 620, 2)), M.TRAIL, .4); }
      if (low > .1 && g.state !== 'menu') for (const s of [-1, 1]) if (Math.random() < low * dt * 70) F.part(p.x + s * R(1, 3.4), SEA + .3, -R(2, 9), s * R(2, 8), R(5, 12) * low, 0, R(.4, .8), .2, .8, '#9fc8ff', .26, 1.5, 0, spd * .8);
      EXT.wind.call(this, dt, spd, 0, -62, 10); for (const q of g.bul) if (q.p.y < SEA) { q.dead = true; if (q.p.z > -120) this.splash(q.p, .35, '#8fc0ff'); } for (const q of g.bolts) if (q.p.y < SEA) { q.dead = true; this.splash(q.p, .3, '#8fc0ff'); }
      this.thT = (this.thT ?? 7) - dt; if (this.thT < 0) { this.thT = R(9, 19); this.bolt = 1; this.gfx.skyU.uFd.value.set(R(-.8, .8), R(.1, .6), -1).normalize(); g.later?.(R(.5, 1.6), () => this.snd.play('thunder', { v: .6, r: R(.8, 1.2) })); } this.bolt = damp(this.bolt || 0, 0, 5, dt); this.gfx.skyU.uFlash.value.set('#a9b8ff').multiplyScalar(this.bolt * (.55 + .45 * Math.sin(t * 66)) * .5); for (const n in I) I[n].done();
    },
    free() { this.sg?.dispose(); this.sg = null; }
  },

  /** shared: moves the falling rain or snow */
  wind(dt, spd, x, y, k) { const u = this.faU; u.uT.value = this.t; u.uV.value.set(x, y, spd * .8); u.uO.value.x += x * dt; u.uO.value.y += y * dt; u.uO.value.z += spd * .8 * dt; const O = u.uO.value; for (const q of ['x', 'y', 'z']) if (Math.abs(O[q]) > 40000) O[q] = 0; },

  ice: {
    build(S) {
      const w = this; floor(w, S, true); fall(w, true, [500, 1200, 2200][this.gfx.q], '#e6f4ff'); this.gfx.mirY = SEA; const T = this.as.tex, u = this.iu = WU({ uHz: { value: col(S.haze) }, uHd: { value: S.hazeD || 560 }, uAu: { value: col('#4dffb0') }, uAk: { value: 1 } }); this.inst = {};
      const ice = (n, tint, key) => { const m = new THREE.MeshStandardMaterial({ map: T[n + '_c'], normalMap: T[n + '_n'], roughness: .42, metalness: 0, envMapIntensity: .85 }); m.normalScale.set(1.0, 1.0); worldly(m, u, { haze: 1, key }); const p = m.onBeforeCompile; m.onBeforeCompile = s => { p(s); if (tint) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{float l=dot(diffuseColor.rgb,vec3(.35,.5,.15));diffuseColor.rgb=mix(vec3(.03,.13,.22),vec3(.62,.84,.95),smoothstep(.02,.42,l));}');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uAu;uniform float uAk;').replace('#include <emissivemap_fragment>', `{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3333));vec3 V=normalize(vViewPosition);vec3 Nw=inverseTransformDirection(normal,viewMatrix);float fr=pow(max(1.-clamp(dot(normal,V),0.,1.),1e-5),2.5);float sn=smoothstep(.45,.75,l);float wy=cameraPosition.y+dot(viewMatrix[1].xyz,-vViewPosition);float hk=smoothstep(-14.,42.,wy);c=mix(vec3(dot(c,vec3(.3333))),c,.62);diffuseColor.rgb=mix(c*vec3(.62,.80,.92),vec3(.88,.93,1.)*(.60+.5*l),clamp(sn+smoothstep(.45,.8,Nw.y)*.8,0.,1.))*mix(.34,1.15,hk);totalEmissiveRadiance+=vec3(.01,.12,.22)*(1.-sn)*pow(clamp(1.-l*1.7,0.,1.),2.)*.55;totalEmissiveRadiance+=vec3(.035,.050,.075)*sn;totalEmissiveRadiance+=uAu*uAk*(max(Nw.y,0.)*.045+fr*.07)*(.25+sn);}`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.34,.95,smoothstep(.30,.62,dot(diffuseColor.rgb,vec3(.3333))));'); }; return m; };
      for (const [n, N] of [['cliff0', 26], ['cliff1', 26]]) this.inst[n] = many(w, this.as.geo[n], ice(n, 0, 'ice'), N); this.inst.arch = many(w, this.as.geo.arch, ice('arch', 1, 'icea'), 8);
      this.su2 = { tSky: this.gfx.skyU.tSky, uGain: this.gfx.skyU.uGain, uT: { value: 0 }, uHz: u.uHz, uHd: u.uHd, uAu: u.uAu, uSun: { value: this.gfx.sunDir }, uSunC: { value: this.gfx.sunCol } };
      this.inst.spike = many(w, this.as.geo.spike, new THREE.ShaderMaterial({
        uniforms: this.su2, vertexShader: 'attribute float aS;varying vec3 n,w,o;varying float s;void main(){vec4 a=modelMatrix*instanceMatrix*vec4(position,1.);w=a.xyz;o=position;s=aS;n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*a;}',
        fragmentShader: NOISE + SKYFN + `varying vec3 n,w,o;varying float s;uniform float uT,uHd;uniform vec3 uHz,uAu,uSun,uSunC;void main(){vec3 N=normalize(cross(dFdx(w),dFdy(w)));if(dot(N,cameraPosition-w)<0.)N=-N;N=normalize(mix(N,normalize(n),.25));vec3 V=cameraPosition-w;float D=length(V);V/=D;float nv=max(dot(N,V),0.);float F=.04+.96*pow(max(1.-nv,1e-5),4.);
          vec3 rf=reflect(-V,N);rf.y=abs(rf.y)+.02;vec3 r1=sky(rf);vec3 tr;tr.r=sky(refract(-V,N,.78)).r;tr.g=sky(refract(-V,N,.75)).g;tr.b=sky(refract(-V,N,.72)).b;float h=clamp(o.y/14.,0.,1.);float cr=vn3(o*vec3(1.3,.5,1.3)+s*40.);float vein=smoothstep(.06,.0,abs(cr-.5))*.5;
          vec3 body=mix(vec3(.01,.10,.20),vec3(.10,.42,.60),h*.8+cr*.3);vec3 c=body*.55+tr*vec3(.5,.85,1.)*1.1+vec3(.25,.75,1.)*vein*.35+uAu*(.05+.16*h);c=mix(c,r1*1.6,F);vec3 H=normalize(uSun+V);c+=uSunC*pow(max(dot(N,H),0.),90.)*2.2;c+=vec3(.5,.85,1.)*pow(max(1.-nv,1e-5),3.)*.30;c=mix(c,vec3(.55,.68,.80)*.35,smoothstep(1.2,0.,o.y+cr*1.4-.6)*.7);float hz=D/uHd;gl_FragColor=vec4(mix(c,uHz,1.-exp(-hz*hz)),1.);}`
      }), 60);
      // curtains of light
      const g = new THREE.PlaneGeometry(1, 1, 220, 1); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
        uniforms: { uT: this.su2.uT, uI: { value: i }, uK: { value: 1 } }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, ...ADD,
        vertexShader: `uniform float uT,uI;varying vec2 p;void main(){p=uv;float a=(uv.x-.5)*3.3+(uI-1.5)*.22;float r=1700.+uI*260.+sin(uv.x*9.+uT*.11+uI*2.)*260.+sin(uv.x*23.-uT*.17+uI)*90.;float b=480.+uI*150.+sin(uv.x*6.+uI*3.+uT*.06)*130.;vec3 q=vec3(sin(a)*r,b+uv.y*(620.+uI*110.),-cos(a)*r);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`,
        fragmentShader: NOISE + `varying vec2 p;uniform float uT,uI,uK;void main(){float x=p.x*60.;float r=vn2(vec2(x+uT*.35+uI*30.,uT*.12))*.6+vn2(vec2(x*3.7-uT*.6,uT*.2+uI))*.4;float r2=vn2(vec2(x*11.+uT*.9,uI*7.));float br=smoothstep(.25,.8,vn2(vec2(p.x*7.-uT*.05,uI*9.+uT*.03)));float bt=smoothstep(0.,.05,p.y);float v=exp(-p.y*(2.6+2.6*(1.-r)))*bt;vec3 c=mix(vec3(.10,1.,.48),vec3(.12,.55,1.),smoothstep(.05,.45,p.y));c=mix(c,vec3(.75,.18,1.),smoothstep(.28,.85,p.y));c+=vec3(1.,.25,.55)*exp(-p.y*28.)*.5;gl_FragColor=vec4(c*v*(.25+r*r*1.5+r2*.35)*br*smoothstep(0.,.12,p.x)*smoothstep(1.,.88,p.x)*.62*uK,0.);}`
      })); m.frustumCulled = false; m.renderOrder = -65; this.gfx.far.add(m); this.farO.push(m); }
      for (let i = 0; i < 26; i++) this.props.push({ n: 'spike', deco: 1, x: (i % 2 ? 1 : -1) * R(20, 33), z: -R(20, 900), s: R(.35, 1.1), sy: R(.7, 1.3), a: R(TAU) });
    },
    restart() { this.dist = 0; },
    tick(dt, spd, g) {
      const t = this.t, F = this.fx, p = g.p, u = this.flU, I = this.inst; u.uT.value = t; u.uD.value = this.dist % 40960; this.fl.position.x = this.gfx.cam.position.x; this.fl.position.z = this.gfx.cam.position.z - 900; this.su2.uT.value = this.iu.uT.value = t; u.uL.value.copy(this.gfx.pts[1].color).multiplyScalar(Math.min(3, this.gfx.pts[1].intensity * .012)); u.uLp.value.copy(this.gfx.pts[1].position); const ak = .8 + .35 * Math.sin(t * .5) + .2 * Math.sin(t * 1.3); this.iu.uAk.value = ak; this.iu.uAu.value.setRGB(.10 + .08 * Math.sin(t * .2), .75, .50 + .25 * Math.sin(t * .27 + 1));
      for (const n in I) I[n].count = 0; const ST = 43, r0 = Math.floor(this.dist / ST), z0 = this.dist - r0 * ST; for (let k = -1; k < 18; k++) for (const s of [-1, 1]) { const row = r0 + k, h = hash(row * 5.7 + s * 3.3), h2 = hash(row * 2.9 + s * 8.1), z = z0 - k * ST; const gap = hash(Math.floor(row / 7) * 4.1 + s) < .18 && row % 7 < 2; if (!gap) I[h < .5 ? 'cliff0' : 'cliff1'].put(s * (41 + h * 9), SEA - 3, z, 1.0 + h2 * .25, .62 + h2 * .62, s < 0 ? 0 : Math.PI, h2); if (row % 2 === 0) I[h2 < .5 ? 'cliff1' : 'cliff0'].put(s * (96 + h2 * 34), SEA - 8, z, 2.1, 1.35 + h * 1.1, s < 0 ? 0 : Math.PI, h); }
      for (const o of this.props) { const zo = o.z; o.z += spd * dt; if (o.n === 'spike') I.spike.put(o.x, SEA - .5, o.z, o.s, o.s * (o.sy || 1), o.a, o.a / TAU, 0, o.lean || 0); else I.arch.put(o.x, SEA - .6, o.z, o.s, o.s, 0, .5); if (o.hit && g.state === 'play' && p.alive) this._bump(o, zo, g); } this.props = this.props.filter(o => { if (o.z < 60) return true; if (o.deco) { o.z -= 960; o.x = Math.sign(o.x) * R(20, 33); return true; } });
      for (const q of [...g.bul, ...g.bolts]) if (q.p.y < SEA) { q.dead = true; F.sparks(q.p, 3, 9, '#bfe8ff', 3, .07, .5, spd * .7); }
      const low = smooth(-3.8, -7.2, p.y) * (p.alive ? 1 : 0); if (low > .1 && g.state !== 'menu') for (const s of [-1, 1]) if (Math.random() < low * dt * 60) F.part(p.x + s * R(1, 3.4), SEA + .3, -R(2, 9), s * R(2, 8), R(3, 8) * low, 0, R(.5, 1), .3, 1.1, '#cfe8ff', .24, 1.5, 0, spd * .8);
      EXT.wind.call(this, dt, spd, Math.sin(t * .3) * 9, -5.5, 1); this.windT = (this.windT ?? 5) - dt; for (const n in I) I[n].done();
    },
    free() { }
  },

  armada: {
    build(S) {
      const u = this.cu = WU({ uHz: { value: col(S.haze) }, uHd: { value: S.hazeD || 620 } }); this.inst = {}; const w = this;
      const lights = `{float run=.6+1.6*pow(fract((vWz-uPz)*.0052+uT*.3),8.);totalEmissiveRadiance+=uGlow*gm*gm*run;vec2 g=(abs(vN0.y)>.6?vO.xz:abs(vN0.x)>.6?vO.zy:vO.xy)*vec2(.62,.62);vec2 id=floor(g),f=fract(g);vec2 fw=fwidth(g);float h=h21(id+vS*91.);float k=smoothstep(.30,.24,abs(f.x-.5))*smoothstep(.14,.10,abs(f.y-.5));totalEmissiveRadiance+=(h>.985?vec3(1.,.25,.12)*step(.5,fract(uT*.7+h*50.)):vec3(1.,.74,.42))*k*step(.93,h)*1.5*smoothstep(.9,.3,max(fw.x,fw.y));}`;
      for (const [n, N] of [['deck0', 74], ['deck1', 74], ['deck2', 74]]) this.inst[n] = many(w, this.as.geo[n], local(worldly(this.as.material(n, { glow: '#4fa8ff', power: 6, rim: S.rim, rimK: .16, env: 1.5 }), u, { haze: 1, key: 'deck' }), 'deck', lights), N);
      const mk = (n, gl, o) => { const m = new THREE.Mesh(this.as.geo[n], worldly(this.as.material(n, { glow: gl, power: 8, rim: S.rim, rimK: .35, env: 1.6 }), u, { haze: 1, key: 'cap' })); m.frustumCulled = false; this.root.add(m); return { m, n, gl, sh: R(2), hp: 1, ...o }; };
      this.cap = []; for (let i = 0; i < 5; i++) this.cap.push(mk('frigate', '#6fc4ff', { side: 1, x: (i % 2 ? 1 : -1) * R(52, 150), y: R(8, 74), z: -90 - i * 135, s: R(1.3, 2.4), v: R(-6, 10), len: 22 })); for (let i = 0; i < 5; i++) this.cap.push(mk('dread', '#ff5a30', { side: -1, x: (i % 2 ? -1 : 1) * R(130, 330), y: R(30, 150), z: -240 - i * 130, s: R(5, 8.5), v: R(-9, 9), len: 12 })); this.sho = [];
    },
    restart() { this.dist = 0; this.lost = 0; },
    tick(dt, spd, g) {
      const t = this.t, F = this.fx, I = this.inst, u = this.cu; u.uT.value = t; u.uPz.value = this.dist % (1 / .0052); for (const n in I) I[n].count = 0; const L = 39.6, r0 = Math.floor(this.dist / L), z0 = this.dist - r0 * L;
      for (let k = -1; k < 17; k++) { const row = r0 + k, z = z0 - k * L, sec = Math.floor(row / 26), q = row - sec * 26; if (row >= 0 && q > 21) { if (q === 22 || q === 25) for (const x of [-22, 0, 22]) F.spr(A.set(x, SEA - 8, z), 9, '#4fa8ff', .5); continue; } for (let i = -3; i <= 3; i++) { const h = hash(row * 7.1 + i * 3.9), a = Math.abs(i); if (a === 3 && (q < 2 || q > 19)) continue; const n = 'deck' + (a === 0 ? (h < .8 ? 0 : 2) : h < .4 ? 0 : h < .78 ? 1 : 2), y = a < 2 ? SEA - 5.5 : a === 2 ? SEA - 2.5 : SEA + 2; I[n].put(i * 21.8, y, z, 1, 1, h > .5 ? 0 : Math.PI, h, 0, a === 3 ? Math.sign(i) * .28 : 0); } }
      for (const c of this.cap) {
        c.z += (spd * .16 + c.v) * dt; const back = c.side > 0 ? 190 : 120; if (c.z > back) { c.z = -R(560, 760); c.x = Math.sign(c.x) * (c.side > 0 ? R(52, 150) : R(130, 330)); c.hp = 1; c.m.visible = true; } if (c.hp <= 0) { c.dt += dt; c.y -= dt * (4 + c.dt * 3); c.rz = (c.rz || 0) + dt * .10; if (Math.random() < dt * 7 && c.dt < 5) F.boom(A.set(c.x + R(-3, 3) * c.s, c.y + R(-1, 1) * c.s, c.z + R(-1, 1) * c.len * c.s), R(5, 13), { shock: false, debris: 2, light: 0 }); if (c.dt > 5 && !c.bang) { c.bang = 1; F.boom(A.set(c.x, c.y, c.z), 30, { dur: 2.2, debris: 20 }); this.snd.play('bigboom', { v: .55, p: Math.sign(c.x) * .7, r: .7 }); g.shake = Math.max(g.shake, .35); c.m.visible = false; } if (c.dt > 9) { c.z = 999; c.bang = c.rz = 0; c.y = Math.max(20, R(20, 110)); } } else c.rz = Math.sin(t * .2 + c.x) * .04;
        c.m.position.set(c.x, c.y + Math.sin(t * .3 + c.z * .01) * 1.5, c.z); c.m.rotation.set(0, c.side > 0 ? 0 : Math.PI * .5 * Math.sign(c.x) + Math.PI, c.rz || 0); c.m.scale.setScalar(c.s); if (c.side > 0 && c.hp > 0) for (const [x, y, z] of [[1.05, .2, 19.3], [-1.05, .2, 19.3], [8.7, -1, 16.2], [-8.7, -1, 16.2]]) { A.set(x, y, z).applyMatrix4(c.m.matrixWorld); B.set(x, y, z + 13).applyMatrix4(c.m.matrixWorld); F.beam(A, B, 1.1 * c.s, '#6fc4ff', 1.1, M.FLAME, x); }
        c.sh -= dt; if (c.sh < 0 && c.hp > 0) { c.sh = R(.12, .5) + (Math.random() < .15 ? 1.6 : 0); const T = this.cap.filter(o => o.side !== c.side && o.hp > 0 && Math.abs(o.z - c.z) < 420), o = T[Math.random() * T.length | 0]; if (o) this.sho.push({ a: V3(c.x + R(-1, 1) * c.s, c.y + c.s * 1.6, c.z + R(-.6, .6) * c.len * c.s), b: V3(o.x + R(-2, 2) * o.s, o.y + R(-1, 1) * o.s, o.z + R(-.6, .6) * o.len * o.s), t: 0, c: c.gl, big: Math.random() < .12, o }); }
      }
      for (const s of this.sho) { const d = s.a.distanceTo(s.b); s.t += dt * (s.big ? 1.5 : 330 / d); if (s.big) F.beam(s.a, s.b, 3.4 * Math.sin(Math.PI * Math.min(1, s.t)), s.c, 1.5, M.BEAM); else { A.lerpVectors(s.a, s.b, s.t); B.lerpVectors(s.a, s.b, Math.min(1, s.t + 12 / d)); F.beam(A, B, .75, s.c, 2, M.BOLT); } if (s.t >= 1) { F.spr(s.b, s.big ? 26 : 9, '#ffd9a0', 2.4, M.STAR); if (Math.random() < .25 || s.big) F.boom(s.b, s.big ? 9 : 3.5, { shock: false, debris: 0, light: 0, sparks: .5 }); if (s.big && s.o.hp > 0) { s.o.hp -= .20; if (s.o.hp <= 0) { s.o.dt = 0; s.o.bang = 0; } } } } this.sho = this.sho.filter(s => s.t < 1);
      for (let i = 0; i < 3; i++) if (Math.random() < dt * 5) { A.set(R(-90, 90), R(-6, 60), -R(80, 420)); F.boom(A, R(1.2, 3), { shock: false, debris: 0, light: 0, sparks: .4, scroll: spd }); }
      if (Math.random() < dt * 24) F.part(R(-50, 50), R(-10, 34), -170, R(-3, 3), R(-1, 3), 0, 2.2, .13, .05, '#ffab5a', 3, 0, 0, spd * .9); for (const q of [...g.bul, ...g.bolts]) if (q.p.y < SEA - 1.2 && r0 % 26 < 22) { q.dead = true; F.sparks(q.p, 4, 12, '#ffc890', 3, .07, .4, spd * .7); }
      for (const n in I) I[n].done();
    },
    /** scripted loss of the nearest allied ship */
    lose() { const c = this.cap.filter(o => o.side > 0 && o.hp > 0 && o.z < -60 && o.z > -420).sort((a, b) => b.z - a.z)[0]; if (c) { c.hp = 0; c.dt = 0; c.bang = 0; this.snd.play('horn', { v: .7 }); } },
    free() { this.sho = []; }
  }
};
