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
  const haloPoints=points.map(p=>new Vector3(p.x,4.72,p.z))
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
      const p=points[list[i]];l.intensity=wet&&p?560:0
      if(p){l.position.set(p.x,4.7,p.z);l.target.position.set(p.x-2.1,.02,p.z+2.9)}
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
  let enabled=false
  return {
    async toggle(){if(!enabled)await ctx.resume();enabled=!enabled;return enabled},
    update({speed,wet,paused}){
      const t=ctx.currentTime,v=Math.abs(speed)
      master.gain.setTargetAtTime(enabled&&!paused ? .60 : 0,t,.08)
      engine.frequency.setTargetAtTime(38+v*2.5,t,.10)
      filtered.frequency.setTargetAtTime(195+v*6,t,.12)
      tires(v*.62,wet?Math.min(.13,v*.004):0,false)
    },
  }
}
