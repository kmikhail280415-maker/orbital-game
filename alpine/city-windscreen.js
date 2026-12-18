import * as T from './engine.js'

// Render on the curved windscreen of the car, in model space. The arc that
// clears each drop and the rubber blade use the same clock and pivot.
const glassFragment=`
uniform float seconds;
uniform float gentle;
varying vec2 windscreen;
const float period=2.18;
const float duration=1.47;
const float startAngle=.052;
const float travel=1.355;
const float pi=3.14159265;

vec3 variation(vec2 cell){
  vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.1030,.0973));
  h+=dot(h,h.yzx+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
}

// Time since the outward or return stroke passed this point. New beads
// form at different rates, leaving a short clear trail behind the blade.
float sincePass(vec2 p,float lengthLimit){
  float sweep=(atan(p.y,p.x)-startAngle)/travel;
  float r=length(p);
  if(sweep<0.||sweep>1.||r>.99*lengthLimit||r<.141)return period;
  float forward=acos(clamp(1.-2.*sweep,-1.,1.))*duration/(2.*pi);
  return min(mod(seconds-forward,period),mod(seconds-duration+forward,period));
}

vec2 blade(vec2 p,float lengthLimit,float angle){
  vec2 axis=vec2(cos(angle),sin(angle));
  vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)));
  float w=.0038+smoothstep(.127,.146,q.x)*.0034;
  float edge=max(abs(q.y)-w,max(-q.x,q.x-lengthLimit));
  float aa=max(.0008,fwidth(q.y)*.6);
  float highlight=smoothstep(w*.24,w*.77,q.y);
  return vec2(1.-smoothstep(-aa,aa,edge),highlight);
}

vec2 bead(vec2 p,float density,float wait){
  vec2 grid=p*density;
  vec3 k=variation(floor(grid));
  float age=fract(k.x+seconds*(.12+.32*k.y));
  vec2 center=.24+k.xy*.5;
  vec2 delta=fract(grid)-center;
  delta.y+=(age*age-.23)*k.z*.28;
  delta.y*=.90-.32*k.z;
  float r=.043+.154*k.z*k.z;
  float amount=smoothstep(.01,.16,age)*(1.-smoothstep(.8,1.,age));
  amount*=smoothstep(.08,.31+k.y,wait)*(.38+.62*k.y);
  float d=length(delta);
  float softness=max(.022,fwidth(delta.x)*.47);
  float alpha=(1.-smoothstep(r-softness,r+softness,d))*amount;
  float shine=1.-smoothstep(.0,.66,length(delta/r-vec2(-.27,-.42)));
  float rim=smoothstep(.57,1.,d/r)*max(0.,-delta.y/r);
  return vec2(alpha,shine+.35*rim);
}

void main(){
  vec2 a=windscreen-vec2(-.648,-.053),b=windscreen-vec2(-.047,-.043);
  float phase=min(1.,mod(seconds,period)/duration);
  float angle=startAngle+travel*.5*(1.-cos(phase*2.*pi));
  float cleared=mix(min(sincePass(a,.824),sincePass(b,.759)),period,gentle);
  vec2 glass=bead(windscreen,36.,cleared);
  vec2 fine=bead(windscreen,78.,cleared);
  if(fine.x>glass.x)glass=fine;
  float opacity=glass.x*(.53-.35*gentle);
  vec3 rgb=mix(vec3(.022,.042,.065),vec3(.96,.985,1.),glass.y);
  if(phase<1.&&gentle<.5){
    vec2 left=blade(a,.824,angle),right=blade(b,.759,angle);
    vec2 sweep=left.x>right.x?left:right;
    rgb=mix(rgb,vec3(.006,.011,.018)+sweep.y*.051,sweep.x);
    opacity=max(opacity,sweep.x);
  }
  if(opacity<.007)discard;
  gl_FragColor=vec4(rgb,opacity);
  #include <colorspace_fragment>
}
`

export function windscreen(model,glass,reduced){
  glass.updateWorldMatrix(true,false)
  const g=glass.geometry
  const points=[],p=new T.Vector3()
  for(let i=0;i<g.index.count;i+=3){
    const tri=[]
    for(let k=0;k<3;k++){
      p.fromBufferAttribute(g.attributes.position,g.index.getX(i+k)).applyMatrix4(glass.matrixWorld)
      // Leave headlight covers, gauge glass, rear panel and door glass alone.
      if(p.z< -1.32||p.z>-.21||p.y<.80||Math.abs(p.x)>.783)break
      tri.push(p.x,p.y,p.z)
    }
    if(tri.length===9)points.push(...tri)
  }
  const screen=new T.BufferGeometry()
  screen.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const uniforms={seconds:{value:0},gentle:{value:0}}
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms,
    vertexShader:`varying vec2 windscreen;
    void main(){
      windscreen=vec2(position.x,(position.y-.812)*2.22);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:glassFragment
  })
  m.forceSinglePass=true
  const mesh=new T.Mesh(screen,m)
  mesh.visible=false;mesh.renderOrder=7;model.add(mesh)
  return {mesh,update(t,show){
    mesh.visible=show
    uniforms.seconds.value=reduced.matches?1.96:t*.001
    uniforms.gentle.value=reduced.matches?1:0
  }}
}
