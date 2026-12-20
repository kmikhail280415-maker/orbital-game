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

// Sample one reversible motion, from the steering wheel to the pavement.
// The feet clear the sill before the character shifts across the door.
export function seatFrame(t,side){
  const lift=smooth(t,.03,.4),lower=smooth(t,.635,.85)
  const turn=smooth(t,.17,.49)*(1-smooth(t,.62,1))
  const seat=1-smooth(t,0,.26),idle=smooth(t,.8,1)
  const vault=Math.min(1-seat,smooth(t,.16,.4))*(1-smooth(t,.61,.8))
  const crossed=smooth(t,.21,.795)
  return {
    offset:-.346+(side*1.63+.346)*crossed,
    back:.072*(1-crossed)+.17*turn,
    yaw:Math.PI-side*(turn*1.36+.55*idle),
    height:.56+.98*lift-.82*lower-.72*idle,
    seat,vault,idle,side
  }
}
