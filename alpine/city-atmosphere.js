import {SpotLight,Vector3} from './engine.js'
import {roadAudio} from './roadAudio.js'

export function nearestLampIndices(points,x,z,limit){
  const entries=[]
  for(let i=0;i<points.length;i++){
    const p=points[i],d=(p.x-x)**2+(p.z-z)**2
    if(d>72**2)continue
    let j=entries.length
    while(j&&entries[j-1][1]>d)j--
    if(j>=limit)continue
    entries.splice(j,0,[i,d]);if(entries.length>limit)entries.pop()
  }
  return entries.map(([i])=>i)
}
export function compass(yaw){
  return ['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][((Math.round(yaw/(Math.PI/4))%8)+8)%8]
}
export function cityLighting(scene,car,points,lite){
  const street=Array.from({length:lite?2:4},()=>{
    const l=new SpotLight(0xffd7a1,0,25,.83,.82,1.55)
    scene.add(l,l.target);return l
  })
  const head=[-1,1].map(side=>{
    const l=new SpotLight(0xfff0da,0,67,.32,.88,1.10)
    l.position.set(.68*side,.72,-2.36);car.add(l,l.target);return l
  })
  const haloPoints=points.map(p=>new Vector3(p.x,p.y??4.72,p.z))
  let cachedAt=-Infinity,wetLast
  return {haloPoints,update(x,z,steer,wet,t){
    for(let j=0;j<head.length;j++){
      const side=j?1:-1,l=head[j]
      l.intensity=wet?(j?95:160):0
      l.target.position.set(side*2.2-steer*3.7,-2.2,-(j?24:34))
    }
    if(wet===wetLast&&t-cachedAt<110)return
    cachedAt=t;wetLast=wet
    const list=nearestLampIndices(points,x,z,street.length)
    street.forEach((l,i)=>{
      const p=points[list[i]];l.intensity=wet&&p?115:0
      if(p){l.position.set(p.x,p.y??4.7,p.z);l.target.position.set(p.x+(p.dx??0)*1.25,.02,p.z+(p.dz??0)*1.25)}
    })
  }}
}

export function createCitySound(Audio){
  if(!Audio)return null
  const ctx=new Audio(),master=ctx.createGain()
  master.gain.value=0;master.connect(ctx.destination)
  const engine=ctx.createOscillator(),filtered=ctx.createBiquadFilter(),engineVol=ctx.createGain()
  engine.type='triangle';filtered.type='lowpass';filtered.frequency.value=260;engineVol.gain.value=.069
  engine.connect(filtered).connect(engineVol).connect(master);engine.start()
  const tireGain=ctx.createGain();tireGain.gain.value=.014;tireGain.connect(master)
  const tires=roadAudio(ctx,tireGain)
  const sole=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.16),ctx.sampleRate)
  const data=sole.getChannelData(0)
  for(let i=0;i<data.length;i++){
    const t=i/ctx.sampleRate
    data[i]=.4*Math.sin(580*t)*Math.exp(-32*t)+(Math.random()-.5)*Math.exp(-25*t)
  }
  let enabled=false
  return {
    async toggle(){if(!enabled)await ctx.resume();enabled=!enabled;return enabled},
    door(closed){
      if(!enabled)return
      for(const [delay,rate,volume] of closed?[[0,.18,.7],[.026,.48,.3]]:[[0,1.65,.22],[.052,1.1,.17]]){
        const hit=ctx.createBufferSource(),gain=ctx.createGain()
        hit.buffer=sole;hit.playbackRate.value=rate;gain.gain.value=volume
        hit.connect(gain).connect(master);hit.start(ctx.currentTime+delay)
      }
    },
    shot(){
      if(!enabled)return
      const burst=ctx.createBufferSource(),gain=ctx.createGain()
      burst.buffer=sole;burst.playbackRate.value=1.38+Math.random()*.13
      gain.gain.value=.85
      burst.connect(gain).connect(master);burst.start()
    },
    step(speed,wet){
      if(!enabled)return
      const hit=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain()
      hit.buffer=sole;hit.playbackRate.value=.95+Math.random()*.13
      filter.frequency.value=wet?3700:1200
      gain.gain.value=.19+speed*.035
      hit.connect(filter).connect(gain).connect(master);hit.start()
    },
    update({speed,wet,paused,walking=false}){
      engineVol.gain.setTargetAtTime(walking?0:.069,ctx.currentTime,.1)
      const t=ctx.currentTime,v=Math.abs(speed)
      master.gain.setTargetAtTime(enabled&&!paused ? .60 : 0,t,.08)
      engine.frequency.setTargetAtTime(38+v*2.5,t,.10)
      filtered.frequency.setTargetAtTime(195+v*6,t,.12)
      tires(v*.62,wet?Math.min(.13,v*.004):0,false)
    },
  }
}

// Two cropped 2:1 panoramas share one texture. Their low horizons fade into
// the same fog as the buildings to avoid a hard skyline at the map boundary.
export function citySky(T,scene,panoramas){
  panoramas.colorSpace=T.SRGBColorSpace
  panoramas.wrapS=T.RepeatWrapping
  const material=new T.MeshBasicMaterial({map:panoramas,side:T.BackSide,depthWrite:false,fog:false})
  const overcast={value:1}
  material.onBeforeCompile=shader=>{
    shader.uniforms.haze={value:scene.fog.color};shader.uniforms.overcast=overcast
    shader.fragmentShader='uniform vec3 haze; uniform float overcast;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',`
        float elevation=vMapUv.y-.5;
        float v=clamp((elevation*1024.+72.+overcast*47.)/584.,.004,.996);
        vec3 distant=texture2D(map,vec2(vMapUv.x,(v+overcast)*.5)).rgb;
        float gray=dot(distant,vec3(.2126,.7152,.0722));
        distant=mix(distant,mix(distant,vec3(gray),.62)*.74,overcast);
        float visibility=smoothstep(-.027,.125,elevation);
        float air=mix(.87,.46,overcast);
        diffuseColor.rgb=mix(haze,distant,air*(.06+.94*visibility));
      `)
  }
  const mesh=new T.Mesh(new T.SphereGeometry(540,64,32),material)
  mesh.scale.x=-1;mesh.rotation.y=1.36;mesh.renderOrder=-3
  scene.add(mesh)
  return {mesh,set(wet){overcast.value=wet?1:0}}
}
