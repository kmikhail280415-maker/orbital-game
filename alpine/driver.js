import {driverStyle} from './appearance.js'
import * as T from './engine.js'

// The wheel clip is sampled by steering angle. Both maps use the same
// hub, seat and eye coordinates. Walking clips use a shared stride phase.
export async function loadDriver(car){
  const {scene:body,animations}=await new T.GLTFLoader().loadAsync('./driver.glb')
  const mixer=new T.AnimationMixer(body),actions={}
  for(const clip of animations){
    const action=mixer.clipAction(clip).play()
    action.paused=true
    actions[clip.name]=action
  }
  body.scale.setScalar(1.1)
  const appearance=driverStyle(T)
  body.traverse(o=>{
    if(o.isMesh){
      o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true
      appearance.bindParts(o.geometry)
      o.material.onBeforeCompile=appearance.shaderHook
      o.material.roughness=.82;o.material.envMapIntensity=.5
    }
  })
  const head=body.getObjectByName('mixamorigHead')
  head.scale.setScalar(.84)
  let phase=0,t=0
  // Mixer skips unchanged tracks. Undo procedural offsets before sampling.
  const overrides=new Map()
  function pose(weights,angle=0){
    for(const [joint,q] of overrides)joint.quaternion.copy(q)
    overrides.clear()
    for(const [name,a] of Object.entries(actions)){
      a.weight=weights[name]||0
      a.time=name==='Wheel'?1+angle*.999:name==='Idle'?t%a.getClip().duration:phase*a.getClip().duration
    }
    mixer.update(0)
  }
  function sit(turn,cockpit){
    if(body.parent!==car)car.add(body)
    body.position.set(-.346,.56,.072)
    body.rotation.set(0,Math.PI,0)
    head.scale.setScalar(cockpit?.001:.84)
    pose({Wheel:1},turn)
  }
  function move(dt,speed){
    t+=dt
    const moving=T.MathUtils.smoothstep(speed,0,.95),run=T.MathUtils.smoothstep(speed,1.65,3.6)
    const half=phase<.5
    phase=(phase+dt*speed/(1.58+run*1.79))%1
    pose({Idle:1-moving,Walk:moving*(1-run),Run:run})
    return moving>.5&&half!==(phase<.5)
  }
  function climb(progress){
    const stand=T.MathUtils.smoothstep(progress,.58,1)
    const sit=1-T.MathUtils.smoothstep(progress,0,.42)
    head.scale.setScalar(.84)
    pose({Wheel:sit,Rise:1-stand-sit,Idle:stand})
  }
  const point=bone=>bone.getWorldPosition(new T.Vector3())
  const bone=name=>body.getObjectByName('mixamorig'+name)
  // Rotate a two-link chain toward a world-space target. The bend direction
  // keeps elbows low and knees forward even as the hips turn.
  function reach(a,b,c,target,pole,weight){
    if(!weight)return
    const start=point(a),joint=point(b),tip=point(c)
    const l=start.distanceTo(joint),r=joint.distanceTo(tip)
    const axis=target.clone().sub(start)
    const d=T.MathUtils.clamp(axis.length(),Math.abs(l-r)+.001,l+r-.001)
    axis.normalize()
    const along=(l*l-r*r+d*d)/(2*d)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const elbow=start.clone().addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l*l-along*along)))
    function aim(parent,child,goal){
      const origin=point(parent)
      const turn=parent.quaternion.clone().setFromUnitVectors(point(child).sub(origin).normalize(),goal.clone().sub(origin).normalize())
      const q=parent.parent.getWorldQuaternion(parent.quaternion.clone())
      const local=q.clone().invert().multiply(turn).multiply(q).multiply(parent.quaternion)
      overrides.set(parent,parent.quaternion.clone())
      parent.quaternion.slerp(local,weight)
    }
    aim(a,b,elbow);aim(b,c,target)
  }
  function board({side,t,seat,idle,lean,grip},handle){
    head.scale.setScalar(.84)
    pose({Wheel:seat,Idle:idle,Rise:Math.max(0,1-seat-idle)})
    for(const joint of [bone('Spine'),head])overrides.set(joint,joint.quaternion.clone())
    bone('Spine').rotateX(.23*lean)
    head.rotateY(side*(.29*lean+.1*grip))
    const hand=side<0?'Left':'Right'
    reach(bone(hand+'Arm'),bone(hand+'ForeArm'),bone(hand+'Hand'),handle,new T.Vector3(0,-1,0),grip)
    for(const s of [-1,1]){
      const leading=s===side,leg=s<0?'Left':'Right'
      const step=T.MathUtils.smoothstep(t,leading?.28:.46,leading?.51:.68)
      const foot=car.localToWorld(new T.Vector3(
        -.346+s*.11+(side*(leading?1.44:1.29)+.346-s*.11)*step,
        .14+.24*Math.sin(Math.PI*step),-.49+(leading?.68:.89)*step))
      const pole=new T.Vector3(side*step,.4,-1+step).transformDirection(car.matrixWorld)
      reach(bone(leg+'UpLeg'),bone(leg+'Leg'),bone(leg+'Foot'),foot,pole,
        T.MathUtils.smoothstep(t,.18,.31)*(1-T.MathUtils.smoothstep(t,.58,.76)))
    }
  }
  function jump({bend,leap}){
    pose({Idle:1-bend-leap,Bend:bend,Leap:leap})
  }
  // Share the driver's geometry and atlas but give each pedestrian their own
  // skeleton, motion phase and fabric palette.
  function pedestrian(scene,n){
    const mesh=new T.Group(),model=body.clone(true),copies=new Map()
    function pair(src,dst){
      copies.set(src,dst)
      src.children.forEach((c,i)=>pair(c,dst.children[i]))
    }
    pair(body,model)
    const style=driverStyle(T)
    style.apply([n%7,(n*5)%7,(n*3+1)%7,(n+4)%7,(n+2)%7])
    let skin
    for(const [src,dst] of copies){
      if(!src.isSkinnedMesh)continue
      skin=dst
      dst.skeleton=src.skeleton.clone()
      dst.skeleton.bones=src.skeleton.bones.map(b=>copies.get(b))
      dst.bind(dst.skeleton,src.bindMatrix)
      dst.material=src.material.clone()
      dst.material.onBeforeCompile=style.shaderHook
    }
    model.position.set(0,0,0);model.rotation.set(0,Math.PI,0)
    model.getObjectByName('mixamorigHead').scale.setScalar(.84)
    const size=1+(n%5-2)*.028
    model.scale.set(size,1.08*size,size)
    mesh.add(model);scene.add(mesh)
    const motion=new T.AnimationMixer(model)
    const [idle,walk]=['Idle','Walk'].map(name=>motion.clipAction(actions[name].getClip()).play())
    walk.paused=true
    let stride=n*.173%1
    function animate(step,seated,dt){
      stride=(stride+step/(1.53*size))%1
      walk.time=stride*walk.getClip().duration
      walk.weight=step>.0001?1:0;idle.weight=1-walk.weight
      motion.update(dt)
    }
    return {mesh,animate,dispose(){
      motion.stopAllAction();motion.uncacheRoot(model)
      skin.skeleton.dispose();skin.material.dispose()
    }}
  }
  sit(0,false)
  return {body,pedestrian,sit,move,climb,appearance,board,jump}
}
