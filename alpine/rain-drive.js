import {CanvasTexture,InstancedMesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,PerspectiveCamera,PlaneGeometry,Vector3,WebGLRenderTarget} from './engine.js'

const clip=(x,a,b)=>Math.max(a,Math.min(b,x))
const waves=[
  [.67,.22,.44],
  [-.29,.51,.33],
  [1.52,.17,.23],
]
const smooth=(a,b,x)=>{const t=clip((x-a)/(b-a),0,1);return t*t*(3-2*t)}
export function puddleAt(x,z){
  return smooth(.27,.69,waves.reduce((n,[a,b,w])=>n+w*Math.sin(a*x+b*z),0))
}

export function splashRate(wet,speed,coverage){
  return wet?clip((Math.abs(speed)-6)/30,0,1)*smooth(.28,.86,coverage)*250:0
}

export function reflectionBudget(width,height){
  const scale=Math.min(.40,576/width,320/height)
  return [Math.max(2,Math.round(width*scale)),Math.max(2,Math.round(height*scale))]
}

// Depth row of an oblique near plane, in mirror-camera coordinates.
export function clipProjection(m,x,y,z,w){
  const qx=(Math.sign(x)+m[8])/m[0],qy=(Math.sign(y)+m[9])/m[5]
  const denom=x*qx+y*qy-z+w*(1+m[10])/m[14]
  if(Math.abs(denom)<1e-5)return false
  const k=2/denom
  m[2]=x*k;m[6]=y*k;m[10]=1+z*k-.006;m[14]=w*k
  return true
}

export function rainyRoad({T,renderer,scene,map,enabled,surface,interval=44}){
  const material=surface?.material??new MeshStandardMaterial({color:0x67707a,map,side:T.DoubleSide,roughness:.29,metalness:.20,envMapIntensity:.8})
  const target=enabled?new WebGLRenderTarget(2,2):null
  const mirror=new PerspectiveCamera()
  const normal=new Vector3(),tip=new Vector3(),offset=new Vector3(),up=new Vector3(),inView=new Vector3(),viewPoint=new Vector3()
  const uniforms={
    ...surface?.uniforms,
    wetMap:{value:target?.texture||null},wetVP:{value:mirror.projectionMatrix.clone()},
    wetPlaneNormal:{value:new Vector3(0,1,0)},wetTick:{value:0},wetReady:{value:0},
  }
  const equation=waves.map(([a,b,w])=>`sin(${a.toFixed(2)}*wetWorld.x+${b.toFixed(2)}*wetWorld.z)*${w.toFixed(2)}`).join('+')
  const standardWater=`
  outgoingLight*=mix(1.0,0.72,water);
  if(wetReady>0.5 && wetClip.w>0.0 && all(greaterThan(wetUV,vec2(0.0))) && all(lessThan(wetUV,vec2(1.0)))){
    float ripple=sin(wetWorld.x*9.0+wetWorld.z*5.4+wetTick*3.8)*cos(wetWorld.z*6.0-wetTick*2.9);
    vec2 warp=vec2(ripple*0.005,ripple*0.0025)*(0.55+water*0.45);
    vec2 s=clamp(wetUV+warp,vec2(0.004),vec2(0.996));
    vec3 reflected=texture2D(wetMap,s).rgb*0.64;
    reflected+=0.18*texture2D(wetMap,s+vec2(0.0025,0.0)).rgb;
    reflected+=0.18*texture2D(wetMap,s-vec2(0.0025,0.0)).rgb;
    vec3 toEye=normalize(cameraPosition-wetWorld);
    float fresnel=pow(clamp(1.0-abs(dot(toEye,wetPlaneNormal)),0.0,1.0),3.0);
    float edge=smoothstep(0.0,0.084,min(min(wetUV.x,1.0-wetUV.x),min(wetUV.y,1.0-wetUV.y)));
    float rangeFade=1.0-smoothstep(24.0,100.0,distance(cameraPosition,wetWorld));
    float strength=(0.14+water*0.73)*(0.30+fresnel*0.70)*edge*rangeFade;
    outgoingLight=mix(outgoingLight,reflected,strength);
  }
`
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 wetWorld;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n wetWorld=(modelMatrix*vec4(transformed,1.0)).xyz;')
    shader.fragmentShader=`varying vec3 wetWorld;
uniform sampler2D wetMap; uniform mat4 wetVP; uniform vec3 wetPlaneNormal;
uniform float wetTick; uniform float wetReady;
${surface?.parameters??''}
`+shader.fragmentShader.replace('#include <opaque_fragment>',`
  vec4 wetClip=wetVP*vec4(wetWorld,1.0);
  vec2 wetUV=wetClip.xy/max(wetClip.w,0.001)*0.5+0.5;
  float water=smoothstep(0.27,0.69,${equation});
  ${surface?.fragment??standardWater}
  #include <opaque_fragment>
`)
  }
  material.customProgramCacheKey=()=>surface?'city-planar-wet-v1':'alpine-planar-wet-v1'
  let last=-Infinity
  return {material,draw({camera,asphalt,hide=[],frame,time,force=false,unchanged=false}){
    if(!target)return
    uniforms.wetTick.value=time/1000
    if(!force&&(unchanged||time-last<interval))return
    last=time
    const [w,h]=reflectionBudget(renderer.domElement.clientWidth||renderer.domElement.width,renderer.domElement.clientHeight||renderer.domElement.height)
    if(w!==target.width||h!==target.height)target.setSize(w,h)
    normal.crossVectors(frame.dir,frame.r).normalize()
    if(normal.y<0)normal.negate()
    offset.copy(camera.position).sub(frame.p)
    if(offset.dot(normal)<=.04){uniforms.wetReady.value=0;return}
    mirror.position.copy(camera.position).addScaledVector(normal,-2*offset.dot(normal))
    camera.getWorldDirection(tip).reflect(normal).add(mirror.position)
    up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
    mirror.up.copy(up);mirror.lookAt(tip);mirror.updateMatrixWorld()
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    inView.copy(normal).transformDirection(mirror.matrixWorldInverse)
    viewPoint.copy(frame.p).applyMatrix4(mirror.matrixWorldInverse)
    if(!clipProjection(mirror.projectionMatrix.elements,inView.x,inView.y,inView.z,-inView.dot(viewPoint))){
      uniforms.wetReady.value=0;return
    }
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert()
    uniforms.wetVP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    uniforms.wetPlaneNormal.value.copy(normal)
    const meshes=[asphalt,...hide],vis=meshes.map(m=>m.visible)
    const saved=renderer.getRenderTarget(),shadowAuto=renderer.shadowMap.autoUpdate
    try{
      meshes.forEach(m=>{m.visible=false})
      renderer.shadowMap.autoUpdate=false
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,mirror)
      uniforms.wetReady.value=1
      return true
    }finally{
      renderer.setRenderTarget(saved)
      renderer.shadowMap.autoUpdate=shadowAuto
      meshes.forEach((m,i)=>{m.visible=vis[i]})
    }
  }}
}

export function puddleSpray(scene,{budget=92,reduced,film=0}={}){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=film?96:48
  const c=canvas.getContext('2d')
  if(!c)return {mesh:new Object3D(),update(){}}
  if(film)c.scale(2,2)
  const halo=c.createRadialGradient(24,24,1,24,24,23)
  halo.addColorStop(0,'#d9e4ebd9');halo.addColorStop(.32,'#d6e0e8a0');halo.addColorStop(1,'#ced8e500')
  c.globalAlpha=film?.195:1
  c.fillStyle=halo;c.fillRect(0,0,48,48)
  if(film){
    c.globalAlpha=1;c.fillStyle='#d3e7ffb5'
    for(let i=0;i<68;i++){
      const angle=i*2.4,r=2+Math.sqrt(i/68)*19
      c.fillRect(24+Math.cos(angle)*r,24+Math.sin(angle)*r,.4+(i%3)*.26,.62+i%2)
    }
  }
  const map=new CanvasTexture(canvas);if(film)map.colorSpace='srgb'
  const mat=new MeshBasicMaterial({map,transparent:true,opacity:film?.48:.72,depthWrite:false})
  const mesh=new InstancedMesh(new PlaneGeometry(),mat,budget);mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh)
  const pool=[],carry=[0,0],dummy=new Object3D(),wheel=new Vector3()
  const finish=()=>{mesh.count=0;pool.length=0;carry.fill(0)}
  return {mesh,update({car,camera,dt,speed,active}){
    if(!active){finish();return}
    dt=clip(dt,0,.06)
    let index=0
    for(const side of [-1,1]){
      car.localToWorld(wheel.set(side*.79,.055,1.32))
      carry[index]+=splashRate(true,speed,film+(1-film)*puddleAt(wheel.x,wheel.z))*dt*(reduced?.matches ? .38 : 1)
      const emitted=Math.min(14,Math.floor(carry[index]));carry[index]-=emitted;index++
      for(let n=0;n<emitted;n++){
        if(pool.length>=budget)pool.shift()
        const r=Math.random(),v=new Vector3(side*(1.2+r*2.2),1.1+r*2.7,Math.sign(speed)*(1.5+r*2.1)).applyQuaternion(car.quaternion)
        pool.push({p:wheel.clone().addScaledVector(v,r*dt),v,t:0,life:.20+r*.44,size:.18+r*.31,turn:r*6.28})
      }
    }
    for(let i=pool.length-1;i>=0;i--){
      const p=pool[i];p.t+=dt
      if(p.t>p.life){pool.splice(i,1);continue}
      p.p.addScaledVector(p.v,dt);p.v.y-=6.4*dt
    }
    pool.forEach((p,i)=>{
      const life=p.t/p.life
      const size=(p.size+life*.39)*(1-smooth(.49,1,life)*.94)*(film?.88:1)
      dummy.position.copy(p.p);dummy.quaternion.copy(camera.quaternion);dummy.rotateZ(p.turn)
      dummy.scale.set(size*1.4,size,1);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix)
    })
    mesh.count=pool.length;mesh.instanceMatrix.needsUpdate=true
  }}
}
