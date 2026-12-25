// Renderer: HDR pipeline, sky, planets, rings, stars, black hole, warp, post-processing.
import * as THREE from 'three';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const col = h => new THREE.Color(h);
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm3(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn3(p);p=p*2.03+vec3(7.1,3.7,1.9);a*=.5;}return s;}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn2(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return s;}`;

// The sky maps are baked with extra resolution straight ahead; this undoes the longitude warp.
export const SKYFN = /* glsl */`
uniform sampler2D tSky;uniform float uGain;
vec3 sky(vec3 d){float y=atan(d.x,-d.z)/3.14159265;float t=y;
 for(int i=0;i<5;i++)t-=(.45*t+.55*t*t*t-y)/(.45+1.65*t*t);
 vec3 c=textureLod(tSky,vec2(t*.5+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5),0.).rgb;return c*uGain;}
// soft light from the horizon: averaged over a wide angle, otherwise every cloud edge becomes a vertical bar
vec3 skyH(vec3 V){vec3 s=vec3(0);for(int i=0;i<6;i++){float a=(float(i)-2.5)*.34,c=cos(a),q=sin(a);s+=sky(normalize(vec3(-V.x*c+V.z*q,.16+.09*float(i-(i/3)*3),-V.x*q-V.z*c)));}return s/6.;}`;

const FAR = { depthTest: false, depthWrite: false };
const PREMUL = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation };
export { PREMUL, ADD, FAR };

const FS_VERT = `varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;

export class Gfx {
  constructor(canvas, q) {
    this.q = q; // quality 0..2
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    r.toneMapping = THREE.NoToneMapping; r.autoClear = true; r.info.autoReset = true;
    r.shadowMap.enabled = q > 0; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scale = 1; this.scene = new THREE.Scene(); this.scene.background = null;
    this.cam = new THREE.PerspectiveCamera(62, 1, .3, 9000);
    this.far = new THREE.Group(); this.scene.add(this.far);
    this.time = 0; this.sunDir = V3(-.6, .4, -.7).normalize(); this.sunCol = col('#fff1dd');
    this.tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)));
    this.tri.frustumCulled = false; this.fsScene = new THREE.Scene(); this.fsScene.add(this.tri); this.fsCam = new THREE.Camera();
    this.shocks = [];
    this.fx = { fade: 0, fadeCol: col('#000'), damage: 0, warp: 0, ca: 0, sat: 1, flash: 0, expo: 1.05, rush: 0, dof: 0, focus: 20, wet: 0, frost: 0, slow: 0 }; this.haze = []; this.mirY = null;
    this._sky(); this._stars(); this._sun(); this._warp(); this._lights(); this._post();
    this.pm = new THREE.PMREMGenerator(r);
    this.bodies = []; this.bh = null;
  }
  _lights() {
    const s = this.sunL = new THREE.DirectionalLight('#fff', 3.2); this.scene.add(s, s.target);
    if (this.q > 0) {
      s.castShadow = true; s.shadow.mapSize.set(1024, 1024); const c = s.shadow.camera;
      c.left = c.bottom = -4.6; c.right = c.top = 4.6; c.near = 1; c.far = 40; s.shadow.bias = -.0012; s.shadow.normalBias = .02; s.shadow.radius = 2.5;
    }
    this.rim = new THREE.DirectionalLight('#88aaff', .8); this.scene.add(this.rim, this.rim.target);
    this.pts = [0, 1].map(() => { const p = new THREE.PointLight('#ffb070', 0, 90, 1.6); this.scene.add(p); return p; }); this.ptI = 0;
  }
  flashLight(pos, color, power) { const p = this.pts[1]; if (power < p.intensity) return; p.position.copy(pos); p.color.set(color); p.intensity = power; }
  _sky() {
    this.skyU = { tSky: { value: null }, uGain: { value: 1 }, uTime: { value: 0 }, uFlash: { value: col('#000') }, uFd: { value: V3(0, 0, -1) } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, ...FAR,
      vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: SKYFN + `varying vec3 d;uniform vec3 uFlash,uFd;void main(){vec3 n=normalize(d);vec3 c=sky(n);
       float l=max(dot(n,uFd),0.);c+=c*uFlash*pow(max(l,1e-5),6.)*9.+uFlash*pow(max(l,1e-5),40.)*.35;gl_FragColor=vec4(c,1.);}`
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 48, 32), m); this.sky.renderOrder = -100; this.sky.frustumCulled = false; this.far.add(this.sky);
  }
  _stars() {
    const n = this.q ? 5200 : 3000, p = new Float32Array(n * 3), a = new Float32Array(n * 4); let s = 9; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const z = R() * 2 - 1, t = R() * 6.283, k = Math.sqrt(1 - z * z); p.set([k * Math.cos(t) * 4000, z * 4000, k * Math.sin(t) * 4000], i * 3);
      const m = Math.pow(R(), 15), h = R(); const c = h < .55 ? [.78, .86, 1] : h < .85 ? [1, .95, .86] : [1, .74, .52]; a.set([...c, m], i * 4);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
    this.starU = { uT: { value: 0 }, uPx: { value: 1 }, uGain: { value: 1 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.starU, ...FAR, ...ADD,
      vertexShader: `attribute vec4 a;uniform float uT,uPx;varying vec4 v;varying float s;void main(){v=a;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);float tw=.78+.22*sin(uT*(1.5+fract(position.x)*4.)+position.y);
       s=1.35+a.w*19.;gl_PointSize=s*uPx;v.rgb*=tw*(.10+.5*fract(position.z*.37)+a.w*3.2);}`,
      fragmentShader: `varying vec4 v;varying float s;uniform float uGain;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);
       float c=exp(-r*r*(3.+s*1.6))*1.5;if(s>5.){float k=max(0.,1.-r);c+=k*k*(.05/(abs(p.x)*s*.6+.12)+.05/(abs(p.y)*s*.6+.12))*.9;}
       gl_FragColor=vec4(v.rgb*c*uGain,0.);}`
    });
    this.stars = new THREE.Points(g, m); this.stars.frustumCulled = false; this.stars.renderOrder = -90; this.far.add(this.stars);
  }
  _sun() {
    this.sunU = { uC: { value: col('#fff') }, uS: { value: 1 }, uT: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.sunU, ...FAR, ...ADD,
      vertexShader: `varying vec2 p;void main(){p=position.xy;vec4 c=modelViewMatrix*vec4(0,0,0,1);c.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*c;}`,
      fragmentShader: `varying vec2 p;uniform vec3 uC;uniform float uS,uT;void main(){float r=length(p);
       float d=smoothstep(.040,.030,r)*55.;float a=atan(p.y,p.x);float rays=.75+.25*sin(a*9.+uT*.1)*sin(a*5.-uT*.07);
       float g=.020/(r*r*5.+.004)*rays+.10/(r+.12);g*=smoothstep(1.,.1,r);gl_FragColor=vec4(uC*(d+g*uS),0.);}`
    });
    this.sun = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.sun.scale.setScalar(1500); this.sun.renderOrder = -80; this.sun.frustumCulled = false; this.far.add(this.sun);
  }
  _warp() {
    this.warpU = { uT: { value: 0 }, uI: { value: 0 }, uA: { value: col('#7ab8ff') }, uB: { value: col('#ff8d5c') } };
    const m = new THREE.ShaderMaterial({
      uniforms: this.warpU, side: THREE.BackSide, ...FAR, ...PREMUL,
      vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: NOISE + `varying vec3 p;uniform float uT,uI;uniform vec3 uA,uB;void main(){
       float a=atan(p.y,p.x)/6.28318;float z=p.z*.004;float dep=smoothstep(-900.,-120.,p.z);float tw=a+z*.18;
       float s=0.;for(int i=0;i<3;i++){float k=48.*pow(2.,float(i));float c=floor(tw*k);float f=fract(tw*k);float h=h11(mod(c,k)+float(i)*71.);
        float l=fract(z*(.35+h)+uT*(1.1+h*1.6)+h*9.);s+=pow(max(l,1e-5),7.)*smoothstep(1.,.955,l)*1.15*smoothstep(0.,.35,f)*smoothstep(1.,.65,f)*step(.45,h)*(1.2-float(i)*.25);}
       float n=fbm3(vec3(cos(a*6.283)*2.2,sin(a*6.283)*2.2,z*2.2+uT*3.));n=smoothstep(.35,.85,n);
       vec3 c=mix(uA,uB,n)*(n*.85+s*3.4);float core=smoothstep(-300.,-900.,p.z);c+=mix(vec3(1),uA,.35)*core*2.6;
       float al=clamp(uI*1.3,0.,1.);gl_FragColor=vec4(c*uI*(.35+.65*dep+core),al*.93);}`
    });
    this.warp = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 1000, 64, 1, true).rotateX(Math.PI / 2).translate(0, 0, -480), m);
    this.warp.renderOrder = -10; this.warp.frustumCulled = false; this.warp.visible = false; this.far.add(this.warp);
  }

  // ---- celestial bodies -------------------------------------------------
  clearBodies() { for (const b of this.bodies) { this.far.remove(b.g); b.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); } this.bodies = []; if (this.bh) { this.far.remove(this.bh.m); this.bh.rt.dispose(); this.bh = null; } }
  /** opts: type terra|giant|lava|moon, tex{c,n,x}, r, atm color, tilt, spin, ring */
  addBody(o) {
    const g = new THREE.Group(), T = o.type;
    const u = { uC: { value: o.tex.c || null }, uN: { value: o.tex.n || null }, uX: { value: o.tex.x || null }, uSun: { value: this.sunDir }, uSunC: { value: this.sunCol }, uPos: { value: V3() }, uR: { value: o.r }, uRot: { value: new THREE.Matrix3() }, uT: { value: 0 }, uAtm: { value: col(o.atm || '#000') }, uTint: { value: col(o.tint || '#fff') }, uRingN: { value: V3(0, 1, 0) }, uRing: { value: new THREE.Vector2(0, 0) }, uAmb: { value: o.amb ?? .012 }, uCam: { value: this.cam.position } };
    const frag = NOISE + RINGFN + /* glsl */`
      varying vec3 wp;uniform sampler2D uC,uN,uX;uniform vec3 uSun,uSunC,uPos,uAtm,uTint,uRingN,uCam;uniform float uR,uT,uAmb;uniform mat3 uRot;uniform vec2 uRing;
      vec2 ll(vec3 n){return vec2(atan(n.z,n.x)/6.2831853,asin(clamp(n.y,-1.,1.))/3.14159265+.5);}
      vec4 tx(sampler2D t,vec2 uv){vec2 b=vec2(fract(uv.x+.5)-.5,uv.y),a=vec2(fract(uv.x),uv.y);vec2 q=fwidth(a.x)<fwidth(b.x)?a:b;return texture2D(t,q);}
      void main(){vec3 N=normalize(wp-uPos),V=normalize(uCam-wp);vec3 L=uRot*N;vec2 uv=ll(L);
       vec3 E=normalize(vec3(-L.z,0.,L.x)+1e-5),No=cross(L,E);No=dot(No,vec3(0,1,0))<0.?-No:No;vec3 S=uRot*uSun,VL=uRot*V;
       float nl=dot(N,uSun);float nv=max(dot(N,V),0.);vec3 c=vec3(0);
      #ifdef TERRA
       vec3 al=tx(uC,uv).rgb;vec3 nt=tx(uN,uv).rgb;vec2 nn=nt.xy*2.-1.;float oc=nt.z;vec3 B=normalize(L+E*nn.x+No*nn.y);
       vec2 cu=uv+vec2(uT*.0009,0.);vec4 x=tx(uX,uv);float cl=tx(uX,cu).r;vec2 so=vec2(dot(S,E),dot(S,No))*.0028;float cs=tx(uX,cu+so).r;
       float day=smoothstep(-.08,.22,nl);float d=max(dot(B,S),0.)*smoothstep(-.12,.1,nl);vec3 sun=uSunC*mix(vec3(1.,.42,.16),vec3(1),smoothstep(-.02,.32,nl));
       c=al*sun*d*(1.-cs*.62)*1.75;vec3 H=normalize(S+VL);float sp=pow(max(dot(normalize(L+vec3(nn*.12,0.)),H),0.),90.)*oc*(1.-cl)*2.4;
       sp+=pow(max(dot(L,H),0.),14.)*oc*(1.-cl)*.16;c+=sun*sp*smoothstep(0.,.15,nl);
       float cd=clamp(nl*.86+.14+(cl-cs)*1.1*nl,0.,1.6);c=mix(c,sun*cd*1.45*vec3(.96,.98,1.),cl*.94);
       c+=vec3(1.,.60,.26)*x.g*x.g*3.6*(1.-day)*(1.-cl*.8);
       float rim=pow(max(1.-nv,1e-5),3.2);vec3 at=mix(vec3(1.,.36,.12)*.9,uAtm,smoothstep(-.05,.38,nl));c+=at*(rim*2.3+.075)*smoothstep(-.22,.35,nl);
      #endif
      #ifdef GIANT
       float lat=L.y;float sh=sin(lat*21.)*.0011+cos(lat*9.)*.0016;vec2 w=uv+vec2(uT*sh,0.);
       vec3 al=tx(uC,w).rgb;float d=smoothstep(-.10,.95,nl)*1.15;vec3 sun=uSunC*mix(vec3(1.,.45,.2),vec3(1),smoothstep(0.,.4,nl));
       if(uRing.y>0.){float k=dot(uSun,uRingN);float t=-dot(wp-uPos,uRingN)/k;if(t>0.){float q=length(wp+uSun*t-uPos);d*=1.-.82*ringD(q,uRing).a;}}
       c=al*uTint*sun*d*1.45;c+=uAtm*pow(max(1.-nv,1e-5),2.6)*smoothstep(-.2,.6,nl)*.85;
      #endif
      #ifdef LAVA
       vec3 al=tx(uC,uv).rgb;vec3 nt=tx(uN,uv).rgb;vec2 nn=nt.xy*2.-1.;vec3 B=normalize(L+E*nn.x+No*nn.y);float d=max(dot(B,S),0.);
       float gl=nt.z;float pu=.82+.18*sin(uT*.8+vn3(L*9.)*12.);gl*=pu;c=al*uSunC*d*2.6;
       c+=vec3(1.,.15,.018)*gl*2.1+vec3(1.,.42,.07)*gl*gl*2.6;c+=uAtm*pow(max(1.-nv,1e-5),2.4)*(.45+.9*smoothstep(-.3,.6,nl));
      #endif
      #ifdef MOON
       vec3 nt=tx(uN,uv).rgb;vec2 nn=nt.xy*2.-1.;vec3 B=normalize(L+E*nn.x+No*nn.y);float d=max(dot(B,S),0.)*smoothstep(-.03,.08,nl);c=uTint*nt.z*uSunC*d*2.6+uAtm*pow(max(1.-nv,1e-5),3.)*.25;
      #endif
       c+=uAmb*uTint;float e=smoothstep(0.,fwidth(nv)*1.6+.002,nv);gl_FragColor=vec4(c*e,e);}`;
    const mat = new THREE.ShaderMaterial({ defines: { [T.toUpperCase()]: 1 }, uniforms: u, ...FAR, ...PREMUL, vertexShader: `varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: frag });
    const s = new THREE.Mesh(new THREE.SphereGeometry(o.r, 128, 80), mat); s.renderOrder = -50 + (o.order || 0); g.add(s);
    let ring = null;
    if (o.atm && T !== 'moon') {
      const am = new THREE.ShaderMaterial({
        uniforms: u, side: THREE.BackSide, ...FAR, ...ADD, vertexShader: mat.vertexShader,
        fragmentShader: `varying vec3 wp;uniform vec3 uSun,uSunC,uPos,uAtm,uCam;uniform float uR;void main(){vec3 d=normalize(wp-uCam),o=uCam-uPos;float b=-dot(o,d);vec3 q=o+d*b;float h=length(q)/uR-1.;
          if(h<0.)discard;vec3 n=normalize(q);float nl=dot(n,uSun);float k=exp(-h*52.)*1.1+exp(-h*17.)*.22;k*=smoothstep(.115,.03,h);
          float f=pow(max(dot(d,uSun),0.),10.);vec3 c=mix(vec3(1.,.34,.10),uAtm,smoothstep(-.12,.30,nl));
          k*=smoothstep(-.42,.32,nl);gl_FragColor=vec4(c*uSunC*k*(1.25+f*3.)*smoothstep(0.,.004,h),0.);}`
      });
      const a = new THREE.Mesh(new THREE.SphereGeometry(o.r * 1.12, 96, 64), am); a.renderOrder = s.renderOrder + .2; g.add(a);
    }
    if (o.ring) {
      u.uRing.value.set(o.ring[0] * o.r, o.ring[1] * o.r);
      const rm = new THREE.ShaderMaterial({
        uniforms: u, side: THREE.DoubleSide, ...FAR, ...PREMUL, vertexShader: mat.vertexShader,
        fragmentShader: NOISE + RINGFN + `varying vec3 wp;uniform vec3 uSun,uSunC,uPos,uRingN,uCam;uniform float uR;uniform vec2 uRing;void main(){
          vec3 p=wp-uPos;vec3 d=wp-uCam;float D=length(d);d/=D;vec3 o=uCam-uPos;float b=dot(o,d);float c=dot(o,o)-uR*uR;float k=b*b-c;
          float hid=0.;if(k>0.){float t=-b-sqrt(k);if(t>0.&&t<D)hid=1.;}if(hid>.5)discard;
          vec4 r=ringD(length(p),uRing);float sb=dot(p,uSun);float sd=length(p-uSun*sb);float sh=sb<0.?smoothstep(uR*.985,uR*1.03,sd):1.;
          float side=sign(dot(uSun,uRingN)*dot(-d,uRingN));float fw=pow(max(dot(d,uSun),0.),6.);
          vec3 cc=r.rgb*r.rgb*uSunC*(side>0.?.62:.30)*(sh*.97+.03)*(1.+fw*1.2)*(.55+.9*mix(vn2(vec2(length(p)*.35,3.)),.5,smoothstep(.2,.8,fwidth(length(p))*.35)));r.a*=.86*smoothstep(30.,260.,D);float far=smoothstep(3200.,1200.,D);gl_FragColor=vec4(cc*r.a,r.a);}`
      });
      ring = new THREE.Mesh(new THREE.RingGeometry(o.ring[0] * o.r, o.ring[1] * o.r, 256, 1).rotateX(-Math.PI / 2), rm); ring.renderOrder = s.renderOrder + .4; ring.frustumCulled = false; g.add(ring);
    }
    this.far.add(g); const b = { g, s, u, o, ring, a: V3().fromArray(o.from), b: V3().fromArray(o.to || o.from), rot: o.rot || 0 }; this.bodies.push(b); return b;
  }
  /** animated star surface (red giant) */
  /** a newborn star: dusty spinning disc, hot core and two jets */
  addDisc(o) {
    const g = new THREE.Group(), u = { uT: { value: 0 }, uPos: { value: V3() }, uA: { value: col(o.c1) }, uB: { value: col(o.c2) }, uD: { value: col(o.c3) }, uAx: { value: V3(0, 1, 0).applyEuler(new THREE.Euler(...o.tilt)) }, uR: { value: o.r } };
    const d = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: u, side: THREE.DoubleSide, ...FAR, ...PREMUL, vertexShader: `varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: NOISE + `varying vec2 p;uniform float uT;uniform vec3 uA,uB,uD;void main(){float r=length(p);if(r>1.)discard;float a=atan(p.y,p.x);float w=a+1.9*log(r+.03)-uT*.05/(r+.12);vec2 q=vec2(cos(w),sin(w));
       float n=fbm3(vec3(q*(1.2+r*5.),r*7.));float f=fbm3(vec3(q*(3.+r*16.),r*26.+3.));float arm=.55+.45*sin(w*2.+n*3.);
       float gap=(1.-.85*exp(-pow(abs((r-.47)/.022),2.)))*(1.-.7*exp(-pow(abs((r-.30)/.012),2.)))*(1.-.6*exp(-pow(abs((r-.71)/.03),2.)));
       float de=smoothstep(.02,.10,r)*smoothstep(1.,.35,r)*(.25+1.1*n*arm)*(.55+.9*f)*gap;float hot=exp(-r*7.5);
       vec3 c=mix(uB,uA,smoothstep(.55,.08,r));c=mix(c,uD,smoothstep(.45,.95,r)*.8);c*=de*(.35+hot*9.+.55*exp(-r*2.6));float dust=smoothstep(.50,.72,f)*de*smoothstep(.1,.3,r);c*=1.-dust*.6;gl_FragColor=vec4(c*1.7,clamp(de*1.15,0.,.93));}`
    })); d.scale.setScalar(o.r); d.rotation.set(...o.tilt); d.renderOrder = -57; g.add(d);
    const j = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: u, ...FAR, ...ADD, vertexShader: `varying vec2 p;uniform vec3 uAx;uniform float uR;void main(){p=position.xy;vec3 c=(modelMatrix*vec4(0,0,0,1)).xyz;vec3 v=normalize(cameraPosition-c);vec3 s=normalize(cross(uAx,v));gl_Position=projectionMatrix*viewMatrix*vec4(c+uAx*p.y*uR*1.5+s*p.x*uR*.30,1.);}`,
      fragmentShader: NOISE + `varying vec2 p;uniform float uT;uniform vec3 uA,uB,uD;void main(){float y=abs(p.y),w=.05+y*.30;float k=exp(-pow(abs(p.x/w),2.)*3.);float n=fbm3(vec3(p.x*3.,y*7.-uT*.35,p.y>0.?1.:7.));float kn=pow(.5+.5*sin(y*26.-uT*1.4+n*5.),6.);k*=smoothstep(1.,.25,y)*smoothstep(0.,.03,y)*(.25+n*.9+kn*1.1)/(1.+y*5.);gl_FragColor=vec4(mix(vec3(.75,.9,1.),uD,y)*k*1.5,0.);}`
    })); j.renderOrder = -56.5; j.frustumCulled = false; g.add(j);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: u, ...FAR, ...ADD, vertexShader: `varying vec2 p;uniform float uR;void main(){p=position.xy;vec4 c=modelViewMatrix*vec4(0,0,0,1);c.xy+=p*uR*.75;gl_Position=projectionMatrix*c;}`,
      fragmentShader: `varying vec2 p;uniform vec3 uA;uniform float uT;void main(){float r=length(p);float k=exp(-r*r*900.)*14.+.018/(r*r*9.+.012)*smoothstep(1.,.0,r);gl_FragColor=vec4(mix(vec3(1.,.95,.86),uA,smoothstep(.0,.25,r))*k*(1.+.06*sin(uT*2.3)),0.);}`
    })); s.renderOrder = -56; s.frustumCulled = false; g.add(s);
    this.far.add(g); const b = { g, s, u, o, star: true, a: V3().fromArray(o.from), b: V3().fromArray(o.to || o.from) }; this.bodies.push(b); return b;
  }
  addStar(o) {
    const g = new THREE.Group(), u = { uT: { value: 0 }, uPos: { value: V3() }, uR: { value: o.r }, uCam: { value: this.cam.position }, uA: { value: col(o.c1) }, uB: { value: col(o.c2) } };
    const vs = `varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
    const s = new THREE.Mesh(new THREE.SphereGeometry(o.r, 96, 64), new THREE.ShaderMaterial({
      uniforms: u, ...FAR, ...PREMUL, vertexShader: vs, fragmentShader: NOISE + `varying vec3 wp;uniform vec3 uPos,uCam,uA,uB;uniform float uT,uR;void main(){
      vec3 N=normalize(wp-uPos),V=normalize(uCam-wp);float nv=max(dot(N,V),0.);vec3 p=N*5.;float w=fbm3(p+uT*.03);float n=fbm3(p*2.2+w*2.6-uT*.05);float c=fbm3(p*7.+n*3.+uT*.09);
      float k=n*.65+c*.5;float spot=smoothstep(.30,.40,fbm3(p*.8+3.));vec3 q=mix(uB*.55,uA,smoothstep(.35,.75,k))*(1.+pow(max(k,1e-5),5.)*5.);q*=mix(.18,1.,spot)*(.35+.85*pow(max(nv,1e-5),.55));q+=uB*pow(abs(1.-nv),2.)*1.4;
      float e=smoothstep(0.,fwidth(nv)*1.6+.002,nv);gl_FragColor=vec4(q*1.0*e,e);}`
    })); s.renderOrder = -56; g.add(s);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: u, ...FAR, ...ADD, vertexShader: `varying vec2 p;uniform float uR;void main(){p=position.xy*2.2;vec4 c=modelViewMatrix*vec4(0,0,0,1);c.xy+=position.xy*uR*2.2;gl_Position=projectionMatrix*c;}`,
      fragmentShader: NOISE + `varying vec2 p;uniform vec3 uA,uB;uniform float uT;void main(){float r=length(p);if(r<.96)discard;float a=atan(p.y,p.x);vec2 q=vec2(cos(a),sin(a));
       float n=fbm3(vec3(q*3.4,r*1.3-uT*.09));float n2=fbm3(vec3(q*9.,r*3.-uT*.22));float h=r-1.;
       float k=exp(-h*5.2)*(.30+n*.8)+exp(-h*26.)*1.2;float pr=smoothstep(.56,.74,n)*exp(-h*7.5)*n2*4.2;k*=smoothstep(1.2,.25,h);gl_FragColor=vec4((uB*k+uA*pr)*.75*smoothstep(.96,1.01,r),0.);}`
    })); h.renderOrder = -57; h.frustumCulled = false; g.add(h);
    this.far.add(g); const b = { g, s, u, o, star: true, a: V3().fromArray(o.from), b: V3().fromArray(o.to || o.from) }; this.bodies.push(b); return b;
  }
  /** Schwarzschild black hole: light rays are integrated through curved space at reduced resolution */
  addHole(o) {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const u = { tSky: this.skyU.tSky, uGain: this.skyU.uGain, uT: { value: 0 }, uO: { value: V3() }, uIV: { value: new THREE.Matrix4() }, uIP: { value: new THREE.Matrix4() }, uM: { value: new THREE.Matrix3() }, uP: { value: 1 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false, defines: { STEPS: [70, 110, 150][this.q] }, vertexShader: FS_VERT,
      fragmentShader: NOISE + SKYFN + `varying vec2 vUv;uniform vec3 uO;uniform mat4 uIV,uIP;uniform mat3 uM;uniform float uT,uP;
      vec4 disk(vec3 p,vec3 d){float r=length(p.xz);float a=atan(p.z,p.x);float om=2.1/pow(max(r,1e-5),1.5);float t=uT*.55;
        float f1=fract(t*.10),f2=fract(t*.10+.5);float A1=a+om*f1*18.,A2=a+om*f2*18.;
        float n1=fbm3(vec3(cos(A1)*r*.9,sin(A1)*r*.9,r*2.6)),n2=fbm3(vec3(cos(A2)*r*.9+9.,sin(A2)*r*.9,r*2.6));float n=mix(n1,n2,abs(f1*2.-1.));
        float s=vn2(vec2(r*7.,2.))*.5+vn2(vec2(r*19.,5.))*.35+.3;float den=smoothstep(2.55,3.3,r)*smoothstep(11.5,5.,r);den*=smoothstep(.16,.78,n*s*1.35+.10);
        vec3 v=normalize(vec3(-p.z,0.,p.x))*sqrt(.5/max(r-1.,.4));float dp=1./(1.+dot(v,d)*.92);dp=clamp(dp,.35,2.6);float gr=sqrt(max(1.-1./r,.02));
        float T=pow(max(3./r,1e-5),1.05)*dp*gr;vec3 c=mix(vec3(1.,.22,.045),vec3(1.,.62,.30),smoothstep(.25,.75,T));c=mix(c,vec3(.86,.92,1.),smoothstep(.8,1.7,T));
        return vec4(c*den*pow(max(dp*gr,1e-5),2.6)*pow(max(3./r,1e-5),1.5)*5.6*uP,clamp(den*.93,0.,1.));}
      void main(){vec4 q=uIP*vec4(vUv*2.-1.,1.,1.);vec3 w=normalize((uIV*vec4(normalize(q.xyz/q.w),0.)).xyz);vec3 d=uM*w,p=uO;
        float b=length(cross(p,d));float lim=17.;if(b>lim||dot(p,d)>0.){gl_FragColor=vec4(0);return;}
        float mask=smoothstep(lim,lim*.66,b);float adv=-dot(p,d)-lim;if(adv>0.)p+=d*adv;p+=d*h21(gl_FragCoord.xy)*.12;
        vec3 h=cross(p,d);float h2=dot(h,h);vec3 v=d,cc=vec3(0);float T=1.,rm=99.;bool in_=false;
        for(int i=0;i<STEPS;i++){float r2=dot(p,p);float r=sqrt(r2);rm=min(rm,r);float ph=smoothstep(1.5,1.95,rm);if(r<1.02){in_=true;break;}if(r>lim*1.25&&dot(p,v)>0.)break;
          float dt=clamp((r-.85)*.15,.035,1.3);if(abs(p.y)<1.2&&r<13.)dt=min(dt,.30+abs(p.y)*.4);
          vec3 a=-1.5*h2*p/(r2*r2*r);vec3 n=p+v*dt;v+=a*dt;
          if(p.y*n.y<0.){float k=p.y/(p.y-n.y);vec4 s=disk(mix(p,n,k),normalize(v));float o=dot(p,v)>0.?ph:1.;cc+=T*s.rgb*o;T*=1.-s.a;}
          float g=exp(-abs(p.y)*4.5)*smoothstep(2.3,3.4,r)*smoothstep(11.,4.,r);cc+=T*vec3(1.,.42,.16)*g*dt*.045*uP;p=n;if(T<.01)break;}
        float al=1.;if(!in_){vec3 o=normalize(v)*uM;vec3 s=sky(o);vec3 g=floor(o*190.);float st=h31(g);if(st>.9965)s+=vec3(.9,.95,1.)*pow(max(0.,1.-length(fract(o*190.)-.5)*2.4),2.)*1.8;cc+=T*s;}
        float ring=0.;gl_FragColor=vec4(cc*mask,al*mask);}`
    });
    const m = new THREE.Mesh(this.tri.geometry, new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture } }, ...FAR, ...PREMUL, vertexShader: `varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `varying vec2 vUv;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}` }));
    m.frustumCulled = false; m.renderOrder = -60; this.far.add(m);
    this.bh = { rt, mat, u, m, o, a: V3().fromArray(o.from), b: V3().fromArray(o.to || o.from), pos: V3(), s: o.s };
    const e = new THREE.Euler(...o.tilt); this.bh.M = new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(e)).transpose(); u.uM.value.copy(this.bh.M);
    this._size?.(); return this.bh;
  }
  setSector(s, tex) {
    this.clearBodies(); this.skyU.tSky.value = tex.sky; this.skyU.uGain.value = s.gain ?? .8; this.starU.uGain.value = s.stars ?? 1;
    this.sunDir.fromArray(s.sun).normalize(); this.sunCol.set(s.sunCol); this.sunU.uC.value.set(s.sunCol); this.sunU.uS.value = s.sunGlow ?? 1; this.sun.visible = s.sunVis !== false; this.sun.scale.setScalar(s.sunSize ?? 1500);
    this.sunL.color.set(s.sunCol); this.sunL.intensity = s.sunPow ?? 3.2; this.rim.color.set(s.rim); this.rim.intensity = s.rimPow ?? 1.1; this.rim.position.fromArray(s.rimDir || [1, -.3, -.6]).multiplyScalar(20);
    for (const b of s.bodies || []) b.star ? this.addStar(b) : b.disc ? this.addDisc(b) : b.hole ? this.addHole(b) : this.addBody({ ...b, tex: { c: tex[b.type + '_c'], n: tex[b.type + '_n'] || tex[b.type], x: tex[b.type + '_x'] } });
    this.grade = s.grade || {}; this.compU.uLift.value.set(this.grade.lift || '#000'); this.compU.uTint.value.set(this.grade.tint || '#fff'); const tone = (v, h) => { const c = col(h || '#808080'); c.convertLinearToSRGB(); v.set(c.r, c.g, c.b).multiplyScalar(2); v.multiplyScalar(3 / (v.x + v.y + v.z)); }; tone(this.compU.uSh.value, this.grade.sh); tone(this.compU.uHi.value, this.grade.hi);
    // image-based lighting captured from the actual sky
    const es = new THREE.Scene(), sm = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), this.sky.material); es.add(sm);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: this.sunCol.clone().multiplyScalar(26) })); sun.position.copy(this.sunDir).multiplyScalar(44); es.add(sun);
    const g0 = this.skyU.uGain.value; this.skyU.uGain.value = g0 * (s.envBoost ?? 2.4); this.envRT?.dispose(); this.envRT = this.pm.fromScene(es, .02, .1, 100); this.scene.environment = this.envRT.texture; this.skyU.uGain.value = g0; sm.geometry.dispose(); sun.geometry.dispose(); sun.material.dispose();
    this.prog = 0; this.place(0);
  }
  place(p) { this.prog = p; for (const b of this.bodies) { b.g.position.lerpVectors(b.a, b.b, p); } if (this.bh) this.bh.pos.lerpVectors(this.bh.a, this.bh.b, p); }

  // ---- post ---------------------------------------------------------------
  _post() {
    const H = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...H, depthBuffer: true, samples: [0, 4, 4][this.q], depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.mir = new THREE.WebGLRenderTarget(4, 4, { ...H, depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.mcam = new THREE.PerspectiveCamera(); this.mirU = { tMir: { value: this.mir.texture }, uMir: { value: new THREE.Matrix4() }, uMk: { value: 0 } };
    this.dof = new THREE.WebGLRenderTarget(4, 4, H); this.streak = new THREE.WebGLRenderTarget(4, 4, H); this.streakA = new THREE.WebGLRenderTarget(4, 4, H);
    this.mips = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, H)); this.ups = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, H)); this.ray = new THREE.WebGLRenderTarget(4, 4, H);
    const M = (f, u) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: FS_VERT, fragmentShader: 'varying vec2 vUv;' + f });
    this.downM = M(`uniform sampler2D t;uniform vec2 px;uniform float first;
      vec3 s(vec2 o){vec3 c=texture2D(t,vUv+o*px).rgb;if(first>.5){c=clamp(c,vec3(0.),vec3(60.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(.75,1.9,l)*1./(1.+l*.045);}return c;}
      void main(){vec3 c=s(vec2(0))*.125;c+=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;c+=(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625;c+=(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125;gl_FragColor=vec4(c,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.upM = M(`uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;
      c+=(texture2D(t,vUv+px*vec2(1,0)).rgb+texture2D(t,vUv-px*vec2(1,0)).rgb+texture2D(t,vUv+px*vec2(0,1)).rgb+texture2D(t,vUv-px*vec2(0,1)).rgb)*2.;
      c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1,-1)).rgb+texture2D(t,vUv+px*vec2(-1,1)).rgb;gl_FragColor=vec4(c/16.*k+texture2D(b,vUv).rgb,1.);}`,
      { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    // depth of field: one spiral gather at half size, blur radius kept in alpha
    this.dofM = M(`uniform sampler2D t,d;uniform vec2 px;uniform float fo,ap,ne,fa,mx;float vz(vec2 u){float z=texture2D(d,u).r*2.-1.;return 2.*ne*fa/(fa+ne-z*(fa-ne));}
      float co(float z){return clamp(abs(1./fo-1./z)*ap,0.,1.)*mx;}
      void main(){float z0=vz(vUv),c0=co(z0);vec3 c=min(texture2D(t,vUv).rgb,vec3(24.));float tot=1.,a=0.,mc=c0;for(int i=0;i<60;i++){float r=mx*sqrt((float(i)+.7)/60.);a+=2.39996323;vec2 u=vUv+vec2(cos(a),sin(a))*px*r;vec3 s=min(texture2D(t,u).rgb,vec3(24.));float z=vz(u),k=co(z);if(z>z0)k=clamp(k,0.,c0*2.);
        float m=smoothstep(r-.5,r+.5,k);c+=mix(c/tot,s,m);tot+=1.;mc=max(mc,m*k);}gl_FragColor=vec4(c/tot,smoothstep(.35,2.2,max(c0,mc*.8)));}`,
      { t: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, fo: { value: 10 }, ap: { value: 3 }, ne: { value: .3 }, fa: { value: 9000 }, mx: { value: 9 } });
    this.ao = new THREE.WebGLRenderTarget(4, 4, H); this.aoM = M(`uniform sampler2D d;uniform vec2 px,pr;uniform float ne,fa;float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}float vz(vec2 u){float z=texture2D(d,u).r*2.-1.;return 2.*ne*fa/(fa+ne-z*(fa-ne));}vec3 vp(vec2 u){float z=vz(u);return vec3((u*2.-1.)*pr*z,-z);}
      void main(){vec2 U=(floor(vUv/px)+.5)*px;vec3 P=vp(U);float z=-P.z;if(z>260.){gl_FragColor=vec4(1.);return;}vec3 r=vp(U+vec2(px.x,0.))-P,l=P-vp(U-vec2(px.x,0.)),t=vp(U+vec2(0.,px.y))-P,b=P-vp(U-vec2(0.,px.y));vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
        float R=.55+z*.030;float sr=clamp(R/z/pr.y*.5,px.y*3.,.11);float a=h(gl_FragCoord.xy)*6.283,o=0.;for(int i=0;i<12;i++){float f=(float(i)+.5)/12.;a+=2.39996;vec2 u=U+vec2(cos(a)*pr.y/pr.x,sin(a))*sr*f;vec3 v=vp(u)-P;float q=dot(v,v);o+=max(0.,dot(v,N)-.012*z*.12-.02)/(q+.02*R)*smoothstep(R*R*2.2,0.,q)*R;}
        gl_FragColor=vec4(vec3(clamp(1.-o*.17,0.,1.)*1.),1.);gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.),smoothstep(150.,260.,z));}`,
      { d: { value: null }, px: { value: new THREE.Vector2() }, pr: { value: new THREE.Vector2() }, ne: { value: .3 }, fa: { value: 9000 } });
    this.pVP = new THREE.Matrix4(); this.iVP = new THREE.Matrix4();
    this.strM = M(`uniform sampler2D t;uniform float px,th,st,fa;void main(){vec3 c=vec3(0);float n=0.;for(int i=-9;i<=9;i++){float x=float(i);float w=exp(-abs(x)*fa);vec3 s=texture2D(t,vUv+vec2(x*px*st,0.)).rgb;c+=max(s-th,0.)*w;n+=w;}gl_FragColor=vec4(c/n,1.);}`, { t: { value: null }, px: { value: 0 }, th: { value: 0 }, st: { value: 1 }, fa: { value: .02 } });
    this.rayM = M(`uniform sampler2D t;uniform vec2 s;uniform float on,asp;float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}void main(){vec3 c=vec3(0);if(on>.01){vec2 d=(s-vUv)/26.*.86;vec2 p=vUv+d*h(gl_FragCoord.xy);float w=1.;
      for(int i=0;i<26;i++){vec2 q=(p-s)*vec2(asp,1.);c+=min(texture2D(t,p).rgb,vec3(3.))*w*smoothstep(.75,.0,length(q));p+=d;w*=.95;}c*=on/26.;}gl_FragColor=vec4(c,1.);}`,
      { t: { value: null }, s: { value: new THREE.Vector2() }, on: { value: 0 }, asp: { value: 1 } });
    this.compU = { t: { value: null }, b: { value: null }, r: { value: null }, m: { value: null }, uT: { value: 0 }, asp: { value: 1 }, sun: { value: new THREE.Vector3() }, sunC: { value: col('#fff') }, fade: { value: 0 }, fadeC: { value: col('#000') }, dmg: { value: 0 }, wrp: { value: 0 }, ca: { value: 0 }, sat: { value: 1 }, fl: { value: 0 }, ex: { value: 1 }, sh: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, rush: { value: 0 }, dirt: { value: dirtMap() }, uSh: { value: V3(1, 1, 1) }, uHi: { value: V3(1, 1, 1) }, uLift: { value: col('#000') }, uTint: { value: col('#fff') }, px: { value: new THREE.Vector2() }, fxaa: { value: this.q ? 0 : 1 }, dofT: { value: null }, dk: { value: 0 }, stT: { value: null }, wet: { value: 0 }, frost: { value: 0 }, slow: { value: 0 }, hz: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, aoT: { value: null }, aoK: { value: 0 }, dT: { value: null }, iVP: { value: this.iVP }, pVP: { value: new THREE.Matrix4() }, mb: { value: 0 }, scr: { value: 0 }, cp: { value: V3() } };
    this.compM = new THREE.ShaderMaterial({
      uniforms: this.compU, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 vUv;varying float vis;uniform sampler2D m;uniform vec3 sun;void main(){vUv=position.xy*.5+.5;float v=0.;if(sun.z>0.)for(int i=0;i<9;i++){float a=float(i)*2.4;vec3 c=textureLod(m,sun.xy+vec2(cos(a),sin(a))*.0016*float(i),0.).rgb;v+=smoothstep(2.,14.,max(c.r,max(c.g,c.b)));}vis=v/9.*sun.z;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 vUv;varying float vis;uniform sampler2D t,b,r,dirt,dofT,stT,aoT,dT;uniform mat4 iVP,pVP;uniform float aoK,mb,scr;uniform vec3 cp;uniform vec4 hz[3];uniform vec3 uSh,uHi;uniform float dk,wet,frost,slow,uT,asp,fade,dmg,wrp,rush,ca,sat,fl,ex,fxaa;uniform vec3 sun,sunC,fadeC,uLift,uTint;uniform vec4 sh[4];uniform vec2 px;
      float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 aces(vec3 x){const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
       x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
      float hexa(vec2 p,float r){p=abs(p);float d=max(p.x*.866+p.y*.5,p.y);return (1.-smoothstep(r*.82,r,d))*(.45+.55*smoothstep(r*.2,r,d));}
      vec3 smp(vec2 u){if(fxaa<.5)return texture2D(t,u).rgb;vec3 c=texture2D(t,u).rgb;const vec3 W=vec3(.3,.59,.11);
       float M=dot(min(c,2.),W),a=dot(min(texture2D(t,u+px*vec2(-1,-1)).rgb,2.),W),d=dot(min(texture2D(t,u+px*vec2(1,-1)).rgb,2.),W),e=dot(min(texture2D(t,u+px*vec2(-1,1)).rgb,2.),W),f=dot(min(texture2D(t,u+px).rgb,2.),W);
       vec2 g=vec2(-((a+d)-(e+f)),(a+e)-(d+f));float k=max((a+d+e+f)*.03,.008);g=clamp(g/(min(abs(g.x),abs(g.y))+k),-6.,6.)*px;if(max(abs(a-f),abs(d-e))<.04)return c;return .5*(texture2D(t,u-g*.17).rgb+texture2D(t,u+g*.17).rgb);}
      float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
      // rain on the glass: beads that swell and dry, and streaks blown outwards by the wind
      vec3 rain(vec2 p){vec2 o=vec2(0);float k=0.;for(int l=0;l<2;l++){float sc=l==0?9.:17.;vec2 q=p*sc+float(l)*7.3,id=floor(q),f=fract(q)-.5;float h=hs(id+3.1),h2=hs(id+19.7);vec2 d=f-(vec2(h,h2)-.5)*.6;float a=fract(uT*(.10+.12*h2)+h*7.);float r=(.10+.22*h*h)*smoothstep(0.,.08,a)*smoothstep(1.,.55,a)*step(.42,h2);float m=step(.004,r)*(1.-smoothstep(r*.55,r+.002,length(d)));o+=d*m*(l==0?1.:.6);k+=m;}
       float R=length(p),A=atan(p.y,p.x);vec2 q=vec2(A*11.,log(R+.05)*3.2-uT*1.25);vec2 id=vec2(floor(q.x),0.);q.y+=hs(id)*9.;id.y=floor(q.y);vec2 f=vec2(fract(q.x)-.5,fract(q.y));float h=hs(id+5.),h2=hs(id+11.);float x=f.x-(h-.5)*.6+.10*sin(f.y*9.+h*6.);float hd=smoothstep(.16,.06,length(vec2(x,(f.y-.72)*1.6)));float tl=smoothstep(.09,.02,abs(x))*smoothstep(.1,.7,f.y)*step(f.y,.72);float m=max(hd,tl*.45)*step(.55,h2)*smoothstep(.10,.32,R);vec2 dr=normalize(p+1e-4);o+=vec2(-dr.y,dr.x)*x*m*1.6+dr*(f.y-.72)*hd*.5;return vec3(o,k+m);}
      vec3 wpos(vec2 u){vec4 w=iVP*vec4(u*2.-1.,texture2D(dT,u).r*2.-1.,1.);return w.xyz/w.w;}
      void main(){vec2 u=vUv,c=u-.5;float r2=dot(c*vec2(asp,1.),c*vec2(asp,1.));float drop=0.;
       if(wet>.01){vec3 w=rain(c*vec2(asp,1.));u-=w.xy*wet*.16/vec2(asp,1.);drop=min(1.,w.z)*wet;}
       float ice=0.;if(frost>.01){vec2 p=c*vec2(asp,1.);float n=vn(p*9.)*.5+vn(p*23.)*.3+vn(p*61.)*.2;ice=smoothstep(.22,1.05,length(p)*.95+(n-.5)*.75-(1.-frost)*.62);float cr=abs(vn(p*34.+n*4.)-.5)*2.;u+=(vec2(vn(p*48.),vn(p*48.+9.))-.5)*ice*.028;ice*=.55+.45*pow(max(1.-cr,1e-5),3.);}
       for(int i=0;i<3;i++){vec4 z=hz[i];if(z.w>0.){vec2 d=(u-z.xy)*vec2(asp,1.);float k=exp(-dot(d,d)/(z.z*z.z));if(k>.02)u+=(vec2(vn(d*95./(.4+z.z*9.)+vec2(0.,uT*16.)),vn(d*80./(.4+z.z*9.)+vec2(uT*13.,4.)))-.5)*k*z.w*.012;}}
       for(int i=0;i<4;i++){vec4 s=sh[i];if(s.w>0.){vec2 d=(u-s.xy)*vec2(asp,1.);float l=length(d);float k=exp(-pow(abs((l-s.z)/.045),2.))*smoothstep(.03,.14,s.z);u-=normalize(d+1e-5)/vec2(asp,1.)*k*s.w*.034;}}
       u-=c*r2*wrp*.32;vec3 col;float q=(ca+wrp*1.4)*.011*(.25+r2*2.2);
       if(q>.0004){col=vec3(texture2D(t,u-c*q).r,texture2D(t,u).g,texture2D(t,u+c*q).b);}else col=smp(u);if(dk>.01){vec4 D=texture2D(dofT,u);col=mix(col,D.rgb,D.a*dk);}
       if(wrp>.05||dmg>.2){vec3 a=vec3(0);for(int i=1;i<7;i++)a+=texture2D(t,u-c*float(i)*.011*(wrp+dmg*.35)).rgb;col=mix(col,a/6.,.62);}
       // everything that rushes past is smeared along its own path; the ship itself stays sharp
       if(mb>.001){vec3 W=wpos(u);float D=distance(W,cp);float k=smoothstep(14.,24.,D);if(k>.01){vec4 o=pVP*vec4(W.x,W.y,W.z-scr*step(D,2500.),1.);vec2 v=(u-(o.xy/o.w*.5+.5))*mb*k;float l=length(v*vec2(asp,1.));if(l>.0012&&o.w>0.){v*=min(1.,.055/l);float j=hs(gl_FragCoord.xy+fract(uT)*37.);vec3 a=vec3(0);float n=0.;for(int i=0;i<9;i++){vec2 q=u+v*((float(i)+j)/9.-.5);float w=distance(wpos(q),cp)>13.5?1.:.0;a+=min(texture2D(t,q).rgb,vec3(30.))*w;n+=w;}if(n>.5)col=mix(col,a/n,smoothstep(.0012,.003,l));}}}
       else if(rush>.02){float k=smoothstep(.05,.62,r2)*rush;if(k>.01){vec3 a=vec3(0);float j=hs(gl_FragCoord.xy);for(int i=0;i<8;i++)a+=texture2D(t,u-c*(float(i)+j)*.013*k).rgb;col=mix(col,a/8.,min(1.,k*3.));}}
       if(aoK>.01){float a=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++)a+=texture2D(aoT,u+(vec2(x,y)*2.-1.)*px*1.5).r;a*=.25;float l=dot(col,vec3(.3,.6,.1));col*=mix(1.,a,aoK*(1.-smoothstep(.45,1.8,l)));}
       if(fxaa<.5&&wet<.01&&dk<.01){vec3 n=(texture2D(t,u+px*vec2(1.,0.)).rgb+texture2D(t,u-px*vec2(1.,0.)).rgb+texture2D(t,u+px*vec2(0.,1.)).rgb+texture2D(t,u-px*vec2(0.,1.)).rgb)*.25;vec3 k=texture2D(t,u).rgb;col+=clamp(k-n,-.10*(k+.05),.10*(k+.05))*.55;}
       vec3 bl=texture2D(b,u).rgb;col+=bl*.20;col+=texture2D(stT,u).rgb*vec3(.35,.60,1.)*.20;if(drop>.01){col=mix(col,col*1.12+bl*.45,drop);}if(ice>.01)col=mix(col,bl*.8+vec3(.10,.17,.22)+col*.45,ice*.8);vec3 di=texture2D(dirt,vUv).rgb;col+=min(bl,vec3(6.))*di*.30;col+=texture2D(r,u).rgb*.75;
       if(vis>.003){vec2 S=(sun.xy-.5)*vec2(asp,1.),P=c*vec2(asp,1.);vec3 f=vec3(0);
        f+=vec3(.55,.75,1.)*hexa(P+S*.36,.030)*.060+vec3(1.,.78,.55)*hexa(P+S*.58,.016)*.10+vec3(.60,.85,1.)*hexa(P+S*.86,.052)*.026+vec3(.85,.75,1.)*hexa(P+S*1.18,.024)*.055;
        vec2 e=P-S;float el=length(e),an=atan(e.y,e.x);float ry=pow(.5+.5*sin(an*7.+1.3),18.)*.6+pow(.5+.5*sin(an*11.-.7),26.)*.5+pow(.5+.5*sin(an*17.+2.1),30.)*.35;f+=sunC*ry*exp(-el*5.2)*.34;
        float st=exp(-abs(e.y)*150.)*exp(-abs(e.x)*2.1)*.26;f+=vec3(.50,.70,1.)*st;f+=sunC*.10/(length(e)*4.+.25);col+=f*vis*sunC;}
       col*=ex*uTint;col+=vec3(1.,.95,.86)*fl;
       float vg=1.-smoothstep(.12,1.05,r2)*.72;col*=vg;col=mix(col,vec3(.95,.05,.03),dmg*smoothstep(.10,.75,r2)*.75);
       float L=dot(col,vec3(.2126,.7152,.0722));if(slow>.01){col=mix(col,vec3(L)*vec3(.62,.92,1.30),slow*(.35+.4*smoothstep(.02,.6,r2)));col+=vec3(.10,.45,.75)*slow*pow(smoothstep(.25,1.0,r2),2.)*.24;}col=max(mix(vec3(L),col,sat*1.10),0.);col+=uLift*.05;{float q=dot(col,vec3(.33));col*=mix(uSh,uHi,smoothstep(.02,.9,q));}col=aces(col*1.55);
       col=mix(12.92*col,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));col=mix(col,fadeC,fade);col+=(hs(gl_FragCoord.xy+fract(uT)*91.)-.5)*.022;gl_FragColor=vec4(col,1.);}`
    });
  }
  resize(w, h, dpr) { this.w = w; this.h = h; this.dpr = dpr; this._size(); }
  _size() {
    if (!this.w) return; const d = this.dpr * this.scale, W = Math.max(2, Math.round(this.w * d)), H = Math.max(2, Math.round(this.h * d));
    this.r.setPixelRatio(1); this.r.setSize(Math.round(this.w * this.dpr), Math.round(this.h * this.dpr), false); this.W = W; this.H = H;
    this.main.setSize(W, H); this.mir.setSize(W >> 1, H >> 1); this.dof.setSize(W >> 1, H >> 1); this.ao.setSize(W >> 1, H >> 1); this.streak.setSize(W >> 3, H >> 3); this.streakA.setSize(W >> 3, H >> 3); this.dofM.uniforms.mx.value = clamp(H / 100, 4, 12); let a = W, b = H; this.mips.forEach((m, i) => { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); m.setSize(a, b); if (i < 5) this.ups[i].setSize(a, b); if (i === 1) this.ray.setSize(a, b); });
    if (this.bh) { const k = this.q ? .6 : .42; this.bh.rt.setSize(Math.round(W * k), Math.round(H * k)); }
    this.cam.aspect = this.w / this.h; this.cam.updateProjectionMatrix(); this.starU.uPx.value = d; this.compU.asp.value = this.cam.aspect; this.compU.px.value.set(1 / W, 1 / H); this.rayM.uniforms.asp.value = this.cam.aspect;
  }
  setQuality(q) {
    this.q = q; this.main.samples = [0, 4, 4][q]; this.main.dispose(); this.compU.fxaa.value = q ? 0 : 1; const sh = q > 0; if (this.r.shadowMap.enabled !== sh) { this.r.shadowMap.enabled = sh; this.sunL.castShadow = sh; this.sunL.shadow.mapSize.set(1024, 1024); const c = this.sunL.shadow.camera; c.left = c.bottom = -4.6; c.right = c.top = 4.6; c.near = 1; c.far = 40; c.updateProjectionMatrix(); this.scene.traverse(o => { if (o.material?.isMeshStandardMaterial) o.material.needsUpdate = true; }); }
    if (this.bh) { this.bh.mat.defines.STEPS = [70, 110, 150][q]; this.bh.mat.needsUpdate = true; }
  }
  pass(mat, target) { this.tri.material = mat; this.r.setRenderTarget(target); this.r.render(this.fsScene, this.fsCam); }
  /** the scene seen from under the water line, for wet streets, ice and sea */
  _mirror() {
    const c = this.cam, v = this.mcam, y = this.mirY, r = this.r; P1.set(0, 0, -1).applyQuaternion(c.quaternion).add(c.position); P2.set(0, 1, 0).applyQuaternion(c.quaternion); v.position.set(c.position.x, 2 * y - c.position.y, c.position.z); v.up.set(P2.x, -P2.y, P2.z); v.lookAt(P1.x, 2 * y - P1.y, P1.z); v.near = c.near; v.far = c.far; v.updateMatrixWorld(); v.projectionMatrix.copy(c.projectionMatrix);
    const U = this.mirU; U.uMk.value = 1; U.uMir.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    // clip everything below the surface with an oblique near plane
    PL.setFromNormalAndCoplanarPoint(P2.set(0, 1, 0), P1.set(0, y - .15, 0)).applyMatrix4(v.matrixWorldInverse); const m = v.projectionMatrix.elements, n = PL.normal, qx = (Math.sign(n.x) + m[8]) / m[0], qy = (Math.sign(n.y) + m[9]) / m[5], qw = (1 + m[10]) / m[14], k = 2 / (n.x * qx + n.y * qy - n.z + PL.constant * qw); m[2] = n.x * k; m[6] = n.y * k; m[10] = n.z * k + 1; m[14] = PL.constant * k; v.projectionMatrixInverse.copy(v.projectionMatrix).invert();
    // only solid things and glows: the water shader adds the sky itself where nothing covers it
    const hid = [this.far, ...(this.noMirror || [])].filter(o => o.visible); for (const o of hid) o.visible = false; const sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.mir); r.setClearColor(0, 0); r.clear(); r.render(this.scene, v); r.shadowMap.autoUpdate = sh; for (const o of hid) o.visible = true;
  }
  project(p, out) { out.copy(p).project(this.cam); return out; }
  shock(pos, k = 1, sp = .75) { this.shocks.push({ p: pos.clone(), t: 0, k, sp }); if (this.shocks.length > 4) this.shocks.shift(); }
  render(dt) {
    const T = this.time += dt, c = this.cam, f = this.fx, U = this.compU; c.updateMatrixWorld(); this.far.position.copy(c.position); this.far.updateMatrixWorld();
    this.starU.uT.value = T; this.sunU.uT.value = T; this.sun.position.copy(this.sunDir).multiplyScalar(3500);
    for (const b of this.bodies) { b.u.uT.value = T; b.s.getWorldPosition(b.u.uPos.value); if (b.star) continue; const o = b.o; E1.set(o.tilt?.[0] || 0, 0, o.tilt?.[1] || 0); M4.makeRotationFromEuler(E1); b.u.uRingN.value.set(0, 1, 0).applyMatrix4(M4); if (b.ring) b.ring.rotation.copy(E1); M5.makeRotationY((o.rot || 0) + T * (o.spin ?? .004)); M4.multiply(M5); b.u.uRot.value.setFromMatrix4(M4).transpose(); }
    this.warp.visible = f.warp > .004; this.warpU.uI.value = f.warp; this.warpU.uT.value = T;
    for (const p of this.pts) p.intensity *= Math.exp(-dt * 7);
    if (this.bh) { const b = this.bh, u = b.u; u.uT.value = T; u.uO.value.copy(b.pos).multiplyScalar(-1 / b.s).applyMatrix3(b.M); u.uIV.value.copy(c.matrixWorld); u.uIP.value.copy(c.projectionMatrixInverse); u.uP.value = b.pow ?? 1; this.pass(b.mat, b.rt); }
    const r = this.r; if (this.mirY !== null && this.q > 0 && f.warp < .5) this._mirror(); else this.mirU.uMk.value = 0;
    r.setRenderTarget(this.main); r.setClearColor(0, 1); r.clear(); r.render(this.scene, c);
    // bloom pyramid
    let src = this.main.texture, w = this.W, h = this.H; const D = this.downM.uniforms;
    this.mips.forEach((m, i) => { D.t.value = src; D.px.value.set(1 / w, 1 / h); D.first.value = i ? 0 : 1; this.pass(this.downM, m); src = m.texture; w = m.width; h = m.height; });
    const P = this.upM.uniforms; src = this.mips[5].texture; w = this.mips[5].width; h = this.mips[5].height;
    for (let i = 4; i >= 0; i--) { P.t.value = src; P.b.value = this.mips[i].texture; P.px.value.set(1 / w, 1 / h); P.k.value = 1.05; this.pass(this.upM, this.ups[i]); src = this.ups[i].texture; w = this.ups[i].width; h = this.ups[i].height; }
    { const Q = this.strM.uniforms, px = 1 / this.mips[2].width; Q.t.value = this.mips[2].texture; Q.px.value = px; Q.th.value = 1; Q.st.value = 1; Q.fa.value = .12; this.pass(this.strM, this.streakA); Q.t.value = this.streakA.texture; Q.th.value = 0; Q.st.value = 6; Q.fa.value = .33; this.pass(this.strM, this.streak); }
    const dk = this.q > 0 && f.dof > .02 ? 1 : 0; if (dk) { const Q = this.dofM.uniforms; Q.t.value = this.main.texture; Q.d.value = this.main.depthTexture; Q.px.value.set(1 / this.dof.width, 1 / this.dof.height); Q.fo.value = f.focus; Q.ap.value = f.dof * f.focus; Q.ne.value = c.near; Q.fa.value = c.far; this.pass(this.dofM, this.dof); }
    const ak = this.q > 0 && f.warp < .3 ? (this.aoK ?? 1) : 0; if (ak) { const Q = this.aoM.uniforms; Q.d.value = this.main.depthTexture; Q.px.value.set(1 / this.W, 1 / this.H); Q.pr.value.set(1 / c.projectionMatrix.elements[0], 1 / c.projectionMatrix.elements[5]); Q.ne.value = c.near; Q.fa.value = c.far; this.pass(this.aoM, this.ao); } U.aoT.value = this.ao.texture; U.aoK.value = ak;
    U.dT.value = this.main.depthTexture; U.pVP.value.copy(this.pVP); this.pVP.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.iVP.copy(this.pVP).invert(); const jump = this.cp0 ? this.cp0.distanceTo(c.position) : 99; (this.cp0 ||= V3()).copy(c.position); U.cp.value.copy(c.position); U.scr.value = this.scroll || 0; U.mb.value = this.q > 0 && dt > 0 && jump < 6 && f.warp < .3 ? Math.min(1, .0105 / dt) * (this.blur ?? 1) : 0;
    U.dofT.value = this.dof.texture; U.dk.value = dk; U.stT.value = this.streak.texture; U.wet.value = this.q ? f.wet : 0; U.frost.value = f.frost; U.slow.value = f.slow;
    for (let i = 0; i < 3; i++) { const h = this.haze[i], v = U.hz.value[i]; if (!h || !this.q) { v.w = 0; continue; } P1.copy(h.p).project(c); const d = h.p.distanceTo(c.position); v.set(P1.x * .5 + .5, P1.y * .5 + .5, h.r / d / Math.tan(c.fov * Math.PI / 360) * .5, P1.z < 1 ? h.k : 0); } this.haze.length = 0;
    // sun on screen
    P1.copy(this.sunDir).multiplyScalar(3000).add(c.position).project(c); const on = this.sun.visible && P1.z < 1 && Math.abs(P1.x) < 1.35 && Math.abs(P1.y) < 1.5 ? 1 : 0;
    U.sun.value.set(P1.x * .5 + .5, P1.y * .5 + .5, on * (1 - f.warp)); const R = this.rayM.uniforms; R.t.value = this.mips[1].texture; R.s.value.set(U.sun.value.x, U.sun.value.y); R.on.value = on * (1 - f.warp); this.pass(this.rayM, this.ray);
    U.t.value = this.main.texture; U.b.value = this.ups[0].texture; U.r.value = this.ray.texture; U.m.value = this.main.texture; U.uT.value = T; U.sunC.value.copy(this.sunCol);
    U.fade.value = f.fade; U.fadeC.value.copy(f.fadeCol); U.dmg.value = f.damage; U.wrp.value = f.warp; U.rush.value = this.q ? f.rush || 0 : 0; U.ca.value = f.ca; U.sat.value = f.sat; U.fl.value = f.flash; U.ex.value = f.expo;
    for (let i = 0; i < 4; i++) { const s = this.shocks[i], v = U.sh.value[i]; if (!s) { v.w = 0; continue; } s.t += dt; P1.copy(s.p).project(c); const k = 1 - s.t / .9; v.set(P1.x * .5 + .5, P1.y * .5 + .5, s.t * s.sp * Math.min(1.6, 30 / Math.max(8, s.p.distanceTo(c.position))), P1.z < 1 && k > 0 ? k * k * s.k : 0); }
    this.shocks = this.shocks.filter(s => s.t < .9); this.pass(this.compM, null);
  }
}
/** smudges and bokeh dust on the lens, revealed only by bright light */
function dirtMap() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const x = c.getContext('2d'); let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 576); x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 150; i++) { const px = R() * 1024, py = R() * 576, r = 5 + Math.pow(R(), 3) * 62, a = .05 + R() * .13, h = 190 + R() * 60; const g = x.createRadialGradient(px, py, 0, px, py, r); const k = `hsla(${h},40%,70%,`; g.addColorStop(0, k + a * .5 + ')'); g.addColorStop(.82, k + a + ')'); g.addColorStop(.93, k + a * 1.3 + ')'); g.addColorStop(1, k + '0)'); x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); }
  for (let i = 0; i < 260; i++) { x.strokeStyle = `rgba(200,220,255,${.03 + R() * .07})`; x.lineWidth = .6 + R() * 1.2; x.beginPath(); const px = R() * 1024, py = R() * 576, a = R() * 7; x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * 20, py + Math.sin(a) * 20, px + Math.cos(a + .5) * 50 * R(), py + Math.sin(a + .5) * 50 * R()); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const E1 = new THREE.Euler(), M4 = new THREE.Matrix4(), M5 = new THREE.Matrix4(), P1 = V3(), P2 = V3(), PL = new THREE.Plane();
const RINGFN = /* glsl */`
vec4 ringD(float r,vec2 R){float x=(r-R.x)/(R.y-R.x);float w=fwidth(x);if(x<0.||x>1.)return vec4(0);
 float n=vn2(vec2(x*26.,1.))*.5+mix(vn2(vec2(x*90.,4.)),.5,smoothstep(.3,1.,w*90.))*.28+mix(vn2(vec2(x*310.,8.)),.5,smoothstep(.25,.8,w*310.))*.22;float g=vn2(vec2(x*7.,12.));
 float d=smoothstep(.12,.72,n*.75+g*.45);d*=1.-.93*smoothstep(.012,.004,abs(x-.62))-.8*smoothstep(.02,.012,abs(x-.335));d=clamp(d,0.,1.);
 d*=smoothstep(0.,.05,x)*smoothstep(1.,.93,x)*(.55+.45*smoothstep(.02,.4,x));vec3 c=mix(vec3(.60,.44,.30),vec3(.98,.88,.74),g*.6+n*.5);c=mix(c,vec3(.70,.78,.86),smoothstep(.7,1.,x)*.5);return vec4(c,d*.94);}`;
