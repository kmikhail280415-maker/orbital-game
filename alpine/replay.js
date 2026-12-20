import {progress as saves} from './progress.js'
// Ten samples per second. Cap unusually long recordings to bound storage on phones.
const key='alpine.ghost.v1', rate=10, limit=12000, stride=6
export function replay(){
  let frames=[],best=[],duration=0,overflow=false
  function sample(pos,yaw,pitch,progress){
    frames.push(Math.round(pos.x*100),Math.round(pos.y*100),Math.round(pos.z*100),
      Math.round(yaw*1000),Math.round(pitch*1000),Math.round(progress*100))
  }
  return {
    start(time,pos,yaw){
      if(time!==duration){
        best=[]
        try{
          const data=JSON.parse(saves.getItem(key))
          if(time>0&&time===data?.time&&Array.isArray(data.frames)
            &&data.frames.length===(Math.ceil(time*rate)+1)*stride
            &&data.frames.length<=(limit+1)*stride&&data.frames.every(Number.isSafeInteger)){
            best=data.frames
            duration=time
          }
        }catch{}
      }
      overflow=false
      frames=[]
      sample(pos,yaw,0,0)
    },
    record(time,pos,yaw,pitch,progress){
      if(overflow)return
      if(time*rate>limit){overflow=true;frames=[];return}
      if(time*rate>=frames.length/stride)sample(pos,yaw,pitch,progress)
    },
    save(time,pos,yaw,pitch,progress){
      if(overflow||time*rate>limit){best=[];duration=0;return}
      sample(pos,yaw,pitch,progress)
      best=frames
      duration=time
      try{saves.setItem(key,JSON.stringify({time,frames}))}catch{}
    },
    at(time){
      if(!best.length||time<0||time>=duration)return null
      const i=Math.floor(time*rate),a=i*stride,b=a+stride
      const t=(time*rate-i)/Math.min(1,duration*rate-i)
      const mix=j=>((1-t)*best[a+j]+t*best[b+j])/100
      const yaw=best[a+3]/1000,diff=best[b+3]/1000-yaw
      return {x:mix(0),y:mix(1),z:mix(2),yaw:yaw+t*Math.atan2(Math.sin(diff),Math.cos(diff)),
        pitch:mix(4)/10,progress:mix(5)}
    }
  }
}
