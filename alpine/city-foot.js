import {canDriveCity} from './city-map.js'
import {gamePointer} from './landscape.js'

export function doorAt(x,z,yaw,person){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(const side of [-1,1]){
    const px=x+side*1.63*c,pz=z+side*1.63*s
    if(canDriveCity(px,pz)&&(!person||Math.hypot(person.x-px,person.z-pz)<1.65))return {x:px,z:pz,side}
  }
}

export function walkable(px,pz,x,z,yaw){
  const dx=px-x,dz=pz-z,c=Math.cos(yaw),s=Math.sin(yaw)
  return (Math.abs(dx*c+dz*s)>1.23||Math.abs(dx*s-dz*c)>2.53)&&canDriveCity(px,pz)
}

export function footControls(stick,sprint){
  let thumb,runner,origin
  const pad={x:0,y:0,run:false,reset(){release();stop()}}
  function release(){
    thumb=null;pad.x=pad.y=0;stick.firstElementChild.style.transform=''
  }
  function stop(){
    runner=null;pad.run=false;sprint.classList.remove('active')
  }
  function move(e){
    if(e.pointerId!==thumb)return
    const p=gamePointer(e),dx=p.x-origin.x,dy=p.y-origin.y
    const radius=stick.offsetWidth*.34,scale=Math.max(radius,Math.hypot(dx,dy))
    pad.x=dx/scale;pad.y=-dy/scale
    stick.firstElementChild.style.transform='translate('+pad.x*radius+'px,'+(-pad.y*radius)+'px)'
  }
  stick.onpointerdown=e=>{
    e.preventDefault()
    const b=stick.getBoundingClientRect()
    origin=gamePointer({clientX:b.left+b.width/2,clientY:b.top+b.height/2})
    thumb=e.pointerId;stick.setPointerCapture(thumb);move(e)
  }
  stick.onpointermove=move
  stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{if(e.pointerId===thumb)release()}
  sprint.onpointerdown=e=>{
    e.preventDefault();runner=e.pointerId;sprint.setPointerCapture(runner)
    pad.run=true;sprint.classList.add('active')
  }
  sprint.onlostpointercapture=sprint.onpointercancel=sprint.onpointerup=e=>{if(e.pointerId===runner)stop()}
  return pad
}
