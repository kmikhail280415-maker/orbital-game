// Shared Ferrari body-origin coordinates also used on the Alpine course.
export function cameraSpec(cabin,wet,speed){
  if(cabin)return {fov:74,cabin:true,eye:[-.346,1.032,.133],tilt:-.15}
  const v=Math.min(1,Math.abs(speed)/40)
  return {fov:54,cabin:false,height:(wet?1.98:2.19)+.55*v,distance:7.08+1.85*v}
}

// Clip the camera boom to the first wall, including grazing angles and
// parallel streets. The physics footprints and render geometry share bounds.
export function cameraRange(buildings,x,z,dx,dz,distance){
  for(const b of buildings){
    const w=b.w*.5+.27,h=b.d*.5+.27
    if(Math.abs(b.x-x)>distance+w||Math.abs(b.z-z)>distance+h)continue
    let near=0,far=distance
    if(Math.abs(dx)<1e-7){
      if(Math.abs(b.x-x)>w)continue
    }else{
      const a=(b.x-w-x)/dx,c=(b.x+w-x)/dx
      near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c))
    }
    if(Math.abs(dz)<1e-7){
      if(Math.abs(b.z-z)>h)continue
    }else{
      const a=(b.z-h-z)/dz,c=(b.z+h-z)/dz
      near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c))
    }
    if(near<=far)distance=near
  }
  return distance
}

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value))
export function createDriveLook(){
  let yaw=0,tilt=0,hold=0
  return {
    get yaw(){return yaw},
    get tilt(){return tilt},
    move(dx,dy,cabin){
      // A right/down swipe aims the view right/down in both camera modes.
      yaw+=dx*.008
      yaw=cabin?clamp(yaw,-.96,.96):Math.atan2(Math.sin(yaw),Math.cos(yaw))
      tilt=clamp(tilt+dy*.005,cabin?-.28:-.14,cabin?.36:.46)
      hold=.45
    },
    settle(dt,dragging,speed){
      if(dragging||Math.abs(speed)<.4)return
      hold=Math.max(0,hold-dt)
      if(hold>0)return
      const factor=Math.exp(-3*dt)
      yaw*=factor;tilt*=factor
    },
    reset(){yaw=tilt=hold=0}
  }
}
