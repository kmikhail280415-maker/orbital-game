import {canDriveCity} from './city-map.js'
import {gamePointer} from './landscape.js'

export function doorAt(x,z,yaw,person,occupied){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(const side of [-1,1]){
    const px=x+side*1.63*c,pz=z+side*1.63*s
    if(!occupied?.(px,pz)&&canDriveCity(px,pz)&&(!person||Math.hypot(person.x-px,person.z-pz)<1.65))return {x:px,z:pz,side}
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

const smooth=(x,a,b)=>{
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// The crouch and leap clips use a hip origin. Idle uses the ground.
export function jumpFrame(time){
  const t=Math.max(0,Math.min(1,(time-.14)/.68))
  const air=4*t*(1-t)
  const bend=time<.14?smooth(time,0,.1)*(1-smooth(time,.1,.2)):
    smooth(time,.72,.84)*(1-smooth(time,.84,1.02))
  const leap=(1-bend)*smooth(time,.1,.28)*(1-smooth(time,.64,.84))
  return {bend,leap,height:.94*bend+1.03*leap+.67*air,air,done:time>=1.02}
}

// Wheel, latch, swing, plant, stand and pull shut. Entry reverses the motion.
export function seatFrame(t,side){
  const open=smooth(t,.09,.33)*(1-smooth(t,.72,.95))
  const pivot=smooth(t,.22,.55),stand=smooth(t,.49,.72)
  const idle=smooth(t,.54,.74),seat=1-smooth(t,.14,.4)
  const release=smooth(t,.84,1)
  const shift=smooth(t,.28,.68)
  return {
    offset:-.346+(side*1.63+.346)*shift,
    back:.072+.12*smooth(t,.52,.7)-.192*smooth(t,.82,1),
    yaw:Math.PI-side*(1.29*pivot-2.48*smooth(t,.58,.77)+1.74*release),
    height:.56+.055*pivot+.505*stand-1.12*idle,
    open,seat,idle,side,t,
    grip:smooth(t,0,.095)*(1-smooth(t,.36,.49))+smooth(t,.62,.73)*(1-smooth(t,.94,1)),
    lean:smooth(t,.18,.46)*(1-smooth(t,.55,.71))
  }
}
