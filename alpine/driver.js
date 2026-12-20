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
  function pose(weights,angle=0){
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
  function vault({side,seat,vault,idle}){
    head.scale.setScalar(.84)
    pose({Wheel:seat,[side<0?'VaultLeft':'VaultRight']:vault,Idle:idle,Rise:Math.max(0,1-seat-vault-idle)})
  }
  function jump({bend,leap}){
    pose({Idle:1-bend-leap,Bend:bend,Leap:leap})
  }
  sit(0,false)
  return {body,sit,move,climb,appearance,vault,jump}
}
